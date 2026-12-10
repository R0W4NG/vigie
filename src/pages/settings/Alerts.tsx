import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonPage,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/react';
import { add, notificationsOffOutline } from 'ionicons/icons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { Banner, EmptyState } from '../../components/common/Feedback';
import StockAvatar from '../../components/common/StockAvatar';
import { useApp } from '../../context/AppContext';
import { useFormat } from '../../hooks/useFormat';
import type { PriceAlert } from '../../models/types';
import { conditionValue, isPriceKind } from '../../services/alerts';
import './Settings.css';

/** Texte lisible d'une alerte : "Prix au-dessus de 200,00 USD" */
const useAlertLabel = () => {
  const { t } = useTranslation();
  const { currencyOf } = useApp();
  const f = useFormat();
  return (alert: PriceAlert) =>
    t(`alerts.kinds.${alert.kind}`, {
      value: isPriceKind(alert.kind)
        ? f.price(alert.threshold, currencyOf(alert.symbol))
        : `${f.number(alert.threshold, 1)} %`,
    });
};

const Alerts: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, saveAlert, stockOf, quotes, positionMap, settings } = useApp();
  const f = useFormat();
  const label = useAlertLabel();
  const alerts = data?.alerts ?? [];

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings" text={t('settings.title')} />
          </IonButtons>
          <IonTitle>{t('alerts.title')}</IonTitle>
          <IonButtons slot="end">
            <IonButton routerLink="/settings/alerts/new" aria-label={t('alerts.create')}>
              <IonIcon slot="icon-only" icon={add} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width" style={{ paddingTop: 8 }}>
          {!settings.notifications.enabled && <Banner kind="warning">{t('alerts.notificationsOff')}</Banner>}
          {alerts.length === 0 ? (
            <EmptyState
              icon={notificationsOffOutline}
              title={t('alerts.emptyTitle')}
              text={t('alerts.emptyText')}
              action={{ label: t('alerts.create'), onClick: () => navigate('/settings/alerts/new') }}
            />
          ) : (
            <IonList inset className="settings-list">
              {alerts.map((a) => {
                const current = conditionValue(a, quotes[a.symbol], positionMap[a.symbol]);
                return (
                  <IonItem key={a.id} routerLink={`/settings/alerts/${a.id}`} detail={false}>
                    <div slot="start">
                      <StockAvatar symbol={a.symbol} size={34} />
                    </div>
                    <IonLabel>
                      <h3 style={{ fontWeight: 650 }}>{stockOf(a.symbol)?.name ?? a.symbol}</h3>
                      <p>{label(a)}</p>
                      <p className="muted">
                        {t(`alerts.frequencies.${a.frequency}`)}
                        {a.lastTriggered
                          ? ` · ${t('alerts.lastTriggered', { date: f.dateTime(a.lastTriggered) })}`
                          : ''}
                      </p>
                    </IonLabel>
                    <IonNote slot="end" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {current?.met && a.active && <span className="v-badge open">{t('alerts.met')}</span>}
                      <IonToggle
                        aria-label={t('alerts.active')}
                        checked={a.active}
                        onClick={(e) => e.stopPropagation()}
                        onIonChange={(e) => saveAlert({ ...a, active: e.detail.checked })}
                      />
                    </IonNote>
                  </IonItem>
                );
              })}
            </IonList>
          )}
          <p className="settings-hint">{t('alerts.note')}</p>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Alerts;
