import {
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import {
  calculatorOutline,
  colorPaletteOutline,
  informationCircleOutline,
  newspaperOutline,
  notificationsOutline,
  personCircleOutline,
  pulseOutline,
  schoolOutline,
} from 'ionicons/icons';
import { useTranslation } from 'react-i18next';

import { Disclaimer } from '../../components/common/Feedback';
import { useApp } from '../../context/AppContext';
import './Settings.css';

/** Ligne du menu : icône, libellé, valeur à droite */
const Row = ({ icon, label, note, link }: { icon: string; label: string; note?: string; link: string }) => (
  <IonItem routerLink={link} detail>
    <IonIcon slot="start" icon={icon} color="primary" />
    <IonLabel>{label}</IonLabel>
    {note && <IonNote slot="end">{note}</IonNote>}
  </IonItem>
);

/** Menu des réglages, regroupé par thème (comme les réglages d'iOS) */
const Settings: React.FC = () => {
  const { t } = useTranslation();
  const { user, data, settings } = useApp();
  const activeAlerts = data?.alerts.filter((a) => a.active).length ?? 0;

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle>{t('settings.title')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width">
          <IonList inset className="settings-list">
            <IonItem routerLink="/settings/profile" detail lines="none">
              <div slot="start" className="settings-avatar" aria-hidden="true">
                {(user?.displayName || user?.username || '?').slice(0, 1).toUpperCase()}
              </div>
              <IonLabel>
                <h2 style={{ fontWeight: 700 }}>{user?.displayName || user?.username}</h2>
                <p className="muted">
                  @{user?.username} · {t(`profiles.${user?.investorProfile ?? 'beginner'}`)}
                </p>
              </IonLabel>
            </IonItem>
          </IonList>

          <IonList inset className="settings-list">
            <IonListHeader>{t('settings.groupApp')}</IonListHeader>
            <Row
              icon={notificationsOutline}
              label={t('settings.notifications')}
              link="/settings/notifications"
              note={settings.notifications.enabled ? t('common.on') : t('common.off')}
            />
            <Row icon={pulseOutline} label={t('settings.alerts')} link="/settings/alerts" note={String(activeAlerts)} />
            <Row icon={newspaperOutline} label={t('settings.content')} link="/settings/content" />
            <Row
              icon={colorPaletteOutline}
              label={t('settings.preferences')}
              link="/settings/preferences"
              note={settings.currency}
            />
          </IonList>

          <IonList inset className="settings-list">
            <IonListHeader>{t('settings.groupTools')}</IonListHeader>
            <Row icon={calculatorOutline} label={t('settings.simulator')} link="/settings/simulator" />
            <Row icon={schoolOutline} label={t('settings.learn')} link="/settings/learn" />
          </IonList>

          <IonList inset className="settings-list">
            <IonListHeader>{t('settings.groupInfo')}</IonListHeader>
            <Row icon={personCircleOutline} label={t('settings.account')} link="/settings/profile" />
            <Row icon={informationCircleOutline} label={t('settings.about')} link="/settings/about" />
          </IonList>
          <Disclaimer />
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Settings;
