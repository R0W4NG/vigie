import { IonBackButton, IonButtons, IonContent, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/react';
import { useTranslation } from 'react-i18next';

import { Banner } from '../../components/common/Feedback';
import { useApp } from '../../context/AppContext';
import { MARKETS } from '../../data/markets';
import { useFormat } from '../../hooks/useFormat';
import './Settings.css';

/** À propos : avertissement légal, sources des données, confidentialité */
const About: React.FC = () => {
  const { t } = useTranslation();
  const { fx, provider } = useApp();
  const f = useFormat();

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings" text={t('settings.title')} />
          </IonButtons>
          <IonTitle>{t('settings.about')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width" style={{ paddingTop: 8 }}>
          <div className="v-card ion-text-center">
            <img src="/favicon.png" alt="" width={56} height={56} style={{ borderRadius: 14 }} />
            <h2 style={{ margin: '8px 0 2px', fontWeight: 800 }}>Vigie</h2>
            <p className="muted" style={{ margin: 0 }}>
              {t('about.version', { version: '1.0.0' })}
            </p>
          </div>

          <Banner kind="warning">{t('about.notAdvice')}</Banner>

          <div className="v-card learn-card">
            <h3>{t('about.dataTitle')}</h3>
            <p>{provider.mode === 'demo' ? t('about.dataDemo') : t('about.dataLive')}</p>
            <div className="v-kv">
              <span>{t('about.fx')}</span>
              <span>
                {fx.source === 'ecb'
                  ? t('about.fxEcb', { date: fx.date === '—' ? fx.date : f.date(fx.date) })
                  : t('about.fxFallback')}
              </span>
            </div>
            <div className="v-kv">
              <span>{t('about.hours')}</span>
              <span>{t('about.hoursValue')}</span>
            </div>
          </div>

          <div className="v-card learn-card">
            <h3>{t('about.marketsTitle')}</h3>
            <p className="muted">{t('about.marketsText')}</p>
            {MARKETS.map((m) => (
              <div key={m.id} className="v-kv">
                <span>
                  {m.flag} {m.name}
                </span>
                <span>
                  {m.open}–{m.close} {m.lunch ? `(${t('about.lunch')} ${m.lunch.start}–${m.lunch.end})` : ''}
                </span>
              </div>
            ))}
          </div>

          <div className="v-card learn-card">
            <h3>{t('about.privacyTitle')}</h3>
            <p>{t('about.privacy1')}</p>
            <p>{t('about.privacy2')}</p>
            <p>{t('about.privacy3')}</p>
          </div>

          <div className="v-card learn-card">
            <h3>{t('about.projectTitle')}</h3>
            <p>{t('about.project')}</p>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default About;
