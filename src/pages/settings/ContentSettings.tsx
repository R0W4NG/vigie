import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonPage,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/react';
import { useTranslation } from 'react-i18next';

import { useApp } from '../../context/AppContext';
import { NEWS_CATEGORIES } from '../../data/defaults';
import type { NewsCategory } from '../../models/types';
import './Settings.css';

const SPONSORED: NewsCategory[] = ['partners', 'brokers'];

/** Choix des actualités et des contenus publicitaires (toujours sous le contrôle de l'utilisateur) */
const ContentSettings: React.FC = () => {
  const { t } = useTranslation();
  const { settings, updateSettings } = useApp();
  const ads = settings.adsEnabled && settings.sponsored;

  const setCategory = (c: NewsCategory, on: boolean) =>
    updateSettings({ newsCategories: { ...settings.newsCategories, [c]: on } });

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings" text={t('settings.title')} />
          </IonButtons>
          <IonTitle>{t('settings.content')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width" style={{ paddingTop: 8 }}>
          <IonList inset className="settings-list">
            <IonListHeader>{t('content.categories')}</IonListHeader>
            {NEWS_CATEGORIES.filter((c) => !SPONSORED.includes(c)).map((c) => (
              <IonItem key={c}>
                <IonToggle checked={settings.newsCategories[c]} onIonChange={(e) => setCategory(c, e.detail.checked)}>
                  <IonLabel>
                    {t(`news.categories.${c}`)}
                    <p className="muted" style={{ whiteSpace: 'normal' }}>
                      {t(`content.help.${c}`)}
                    </p>
                  </IonLabel>
                </IonToggle>
              </IonItem>
            ))}
          </IonList>

          <IonList inset className="settings-list">
            <IonListHeader>{t('content.ads')}</IonListHeader>
            <IonItem>
              <IonToggle
                checked={settings.adsEnabled}
                onIonChange={(e) => updateSettings({ adsEnabled: e.detail.checked })}
              >
                <IonLabel>
                  {t('content.adsEnabled')}
                  <p className="muted" style={{ whiteSpace: 'normal' }}>
                    {t('content.adsHelp')}
                  </p>
                </IonLabel>
              </IonToggle>
            </IonItem>
            <IonItem>
              <IonToggle
                checked={settings.sponsored}
                disabled={!settings.adsEnabled}
                onIonChange={(e) => updateSettings({ sponsored: e.detail.checked })}
              >
                <IonLabel>{t('content.sponsored')}</IonLabel>
              </IonToggle>
            </IonItem>
            {SPONSORED.map((c) => (
              <IonItem key={c}>
                <IonToggle
                  checked={settings.newsCategories[c]}
                  disabled={!ads}
                  onIonChange={(e) => setCategory(c, e.detail.checked)}
                >
                  <IonLabel>
                    {t(`news.categories.${c}`)}
                    <p className="muted" style={{ whiteSpace: 'normal' }}>
                      {t(`content.help.${c}`)}
                    </p>
                  </IonLabel>
                </IonToggle>
              </IonItem>
            ))}
          </IonList>
          <p className="settings-hint">{t('content.adsNote')}</p>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default ContentSettings;
