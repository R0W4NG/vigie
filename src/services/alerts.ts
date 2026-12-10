import type { AlertKind, Position, PriceAlert, Quote } from '../models/types';

// ============================================================================
// Évaluation des alertes de prix.
// Les messages restent INFORMATIFS : "X a dépassé 200 USD", jamais "c'est le moment de vendre".
// ============================================================================

export const UP_KINDS: AlertKind[] = ['PRICE_ABOVE', 'DAY_UP', 'POSITION_GAIN'];
export const DOWN_KINDS: AlertKind[] = ['PRICE_BELOW', 'DAY_DOWN', 'POSITION_LOSS'];

/** Le seuil est-il un prix (dans la devise de l'action) ou un pourcentage ? */
export const isPriceKind = (kind: AlertKind) => kind === 'PRICE_ABOVE' || kind === 'PRICE_BELOW';
/** Ces alertes ont besoin d'une position dans le portefeuille (comparaison au PRU) */
export const needsPosition = (kind: AlertKind) => kind === 'POSITION_GAIN' || kind === 'POSITION_LOSS';

export const conditionValue = (
  alert: PriceAlert,
  quote: Quote | undefined,
  position: Position | undefined,
): { met: boolean; value: number } | null => {
  if (!quote) return null;
  switch (alert.kind) {
    case 'PRICE_ABOVE':
      return { met: quote.price >= alert.threshold, value: quote.price };
    case 'PRICE_BELOW':
      return { met: quote.price <= alert.threshold, value: quote.price };
    case 'DAY_UP':
      return { met: quote.changePct >= alert.threshold, value: quote.changePct };
    case 'DAY_DOWN':
      return { met: quote.changePct <= -alert.threshold, value: quote.changePct };
    case 'POSITION_GAIN':
      if (!position || position.quantity <= 0) return null;
      return { met: position.unrealizedPct >= alert.threshold, value: position.unrealizedPct };
    case 'POSITION_LOSS':
      if (!position || position.quantity <= 0) return null;
      return { met: position.unrealizedPct <= -alert.threshold, value: position.unrealizedPct };
  }
};

const localDay = (t: number) => new Date(t).toDateString();

/** Respect de la fréquence choisie : une fois, une fois par jour, au plus une fois par heure */
export const canTrigger = (alert: PriceAlert, now: number) => {
  if (!alert.active) return false;
  if (!alert.lastTriggered) return true;
  if (alert.frequency === 'DAILY') return localDay(alert.lastTriggered) !== localDay(now);
  if (alert.frequency === 'HOURLY') return now - alert.lastTriggered >= 3600_000;
  return false; // ONCE : déjà déclenchée
};

export interface TriggeredAlert {
  alert: PriceAlert;
  value: number;
}

export const evaluateAlerts = (
  alerts: PriceAlert[],
  quotes: Record<string, Quote | undefined>,
  positions: Record<string, Position | undefined>,
  now: number,
  enabled: { up: boolean; down: boolean },
): { triggered: TriggeredAlert[]; next: PriceAlert[] } => {
  const triggered: TriggeredAlert[] = [];
  const next = alerts.map((alert) => {
    const isUp = UP_KINDS.includes(alert.kind);
    if ((isUp && !enabled.up) || (!isUp && !enabled.down)) return alert;
    if (!canTrigger(alert, now)) return alert;
    const result = conditionValue(alert, quotes[alert.symbol], positions[alert.symbol]);
    if (!result?.met) return alert;
    triggered.push({ alert, value: result.value });
    return { ...alert, lastTriggered: now, active: alert.frequency === 'ONCE' ? false : alert.active };
  });
  return { triggered, next };
};
