import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '../hooks/useFormat';
import type { MarketId } from '../models/types';
import { getMarketStatus } from '../services/marketHours';

/** Statut des places boursières : ouverte / fermée, prochaine ouverture dans le fuseau de l'utilisateur */
const MarketStatusList: React.FC<{ markets: MarketId[] }> = ({ markets }) => {
  const { t } = useTranslation();
  const f = useFormat();
  // Mise à jour chaque minute pour que les statuts restent justes
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const isToday = (d: Date) => f.shortDate(d) === f.shortDate(now);

  return (
    <div>
      {markets.map((id) => {
        const s = getMarketStatus(id, now);
        let detail = '';
        if (s.state === 'open' && s.closesAt) detail = t('marketStatus.closesAt', { time: f.time(s.closesAt) });
        else if (s.state === 'lunch' && s.nextOpen) detail = t('marketStatus.lunch', { time: f.time(s.nextOpen) });
        else if (s.nextOpen)
          detail = isToday(s.nextOpen)
            ? t('marketStatus.opensAt', { time: f.time(s.nextOpen) })
            : t('marketStatus.opensOn', { date: f.dateTime(s.nextOpen) });
        return (
          <div key={id} className="v-kv" style={{ alignItems: 'center' }}>
            <span style={{ color: 'var(--ion-text-color)' }}>
              <span aria-hidden="true">{s.market.flag}</span> {s.market.name}
              <br />
              <small className="muted">
                {detail}
                {s.closedReason === 'holiday' ? ` · ${t('marketStatus.holiday')}` : ''}
              </small>
            </span>
            <span>
              <span className={`v-badge ${s.state === 'open' ? 'open' : 'closed'}`}>
                {t(`marketStatus.${s.state}`)}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
};

export default MarketStatusList;
