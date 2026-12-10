import {
  IonAccordion,
  IonAccordionGroup,
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { useTranslation } from 'react-i18next';

import { Disclaimer } from '../../components/common/Feedback';
import './Settings.css';

const TOPICS = [
  'share',
  'avgCost',
  'unrealized',
  'dividend',
  'diversification',
  'currency',
  'fees',
  'volatility',
  'marketHours',
  'risk',
];

/** Fiches pédagogiques : vocabulaire de base de l'investisseur (contenu neutre, sans conseil) */
const Learn: React.FC = () => {
  const { t } = useTranslation();
  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings" text={t('settings.title')} />
          </IonButtons>
          <IonTitle>{t('settings.learn')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width" style={{ paddingTop: 8 }}>
          <p className="settings-hint" style={{ marginTop: 0 }}>
            {t('learn.intro')}
          </p>
          <IonAccordionGroup className="settings-list" style={{ margin: '0 16px 14px', overflow: 'hidden' }}>
            {TOPICS.map((topic) => (
              <IonAccordion key={topic} value={topic}>
                <IonItem slot="header">
                  <IonLabel style={{ fontWeight: 650 }}>{t(`learn.topics.${topic}.title`)}</IonLabel>
                </IonItem>
                <div slot="content" className="ion-padding learn-card">
                  <p>{t(`learn.topics.${topic}.text`)}</p>
                  <p className="muted">
                    <em>{t(`learn.topics.${topic}.example`)}</em>
                  </p>
                </div>
              </IonAccordion>
            ))}
          </IonAccordionGroup>
          <Disclaimer />
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Learn;
