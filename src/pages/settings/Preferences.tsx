import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToggle,
  IonToolbar,
  useIonAlert,
} from '@ionic/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useApp } from '../../context/AppContext';
import { deviceTimezone, TIMEZONES, WIDGETS } from '../../data/defaults';
import type { BaseCurrency, DataMode, Language, ThemeMode } from '../../models/types';
import { liveModeAvailable } from '../../services/market';
import { parseDecimal } from '../../utils/format';
import './Settings.css';

/** Affichage, devise, langue, thème, fuseau horaire, tableau de bord, données */
const Preferences: React.FC = () => {
  const { t } = useTranslation();
  const [presentAlert] = useIonAlert();
  const { settings, updateSettings, loadSamplePortfolio, clearPortfolio, data, showToast } = useApp();
  const [goal, setGoal] = useState(settings.goal ? String(settings.goal) : '');

  const timezones = [...new Set([deviceTimezone(), ...TIMEZONES, settings.timezone])];

  const saveGoal = () => {
    const v = parseDecimal(goal);
    updateSettings({ goal: goal.trim() === '' ? null : Number.isFinite(v) && v > 0 ? v : settings.goal });
  };

  const confirmClear = () =>
    presentAlert({
      header: t('prefs.clearTitle'),
      message: t('prefs.clearText'),
      buttons: [
        { text: t('common.cancel'), role: 'cancel' },
        {
          text: t('common.delete'),
          role: 'destructive',
          handler: () => {
            clearPortfolio();
            showToast(t('prefs.cleared'));
          },
        },
      ],
    });

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings" text={t('settings.title')} />
          </IonButtons>
          <IonTitle>{t('settings.preferences')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width" style={{ paddingTop: 8 }}>
          {/* ----- Affichage ----- */}
          <IonList inset className="settings-list">
            <IonListHeader>{t('prefs.display')}</IonListHeader>
            <IonItem>
              <IonLabel>{t('prefs.theme')}</IonLabel>
            </IonItem>
            <div className="ion-padding-horizontal" style={{ paddingBottom: 10 }}>
              <IonSegment
                value={settings.theme}
                onIonChange={(e) => updateSettings({ theme: e.detail.value as ThemeMode })}
              >
                {(['system', 'light', 'dark'] as const).map((m) => (
                  <IonSegmentButton key={m} value={m}>
                    <IonLabel>{t(`prefs.themes.${m}`)}</IonLabel>
                  </IonSegmentButton>
                ))}
              </IonSegment>
            </div>
            <IonItem>
              <IonSelect
                label={t('prefs.language')}
                interface="popover"
                value={settings.language}
                onIonChange={(e) => updateSettings({ language: e.detail.value as Language })}
              >
                <IonSelectOption value="fr">Français</IonSelectOption>
                <IonSelectOption value="en">English</IonSelectOption>
              </IonSelect>
            </IonItem>
            <IonItem>
              <IonSelect
                label={t('prefs.currency')}
                interface="popover"
                value={settings.currency}
                onIonChange={(e) => updateSettings({ currency: e.detail.value as BaseCurrency })}
              >
                {(['CHF', 'EUR', 'USD'] as const).map((c) => (
                  <IonSelectOption key={c} value={c}>
                    {c}
                  </IonSelectOption>
                ))}
              </IonSelect>
            </IonItem>
            <IonItem>
              <IonSelect
                label={t('prefs.timezone')}
                interface="action-sheet"
                value={settings.timezone}
                onIonChange={(e) => updateSettings({ timezone: e.detail.value })}
              >
                {timezones.map((tz) => (
                  <IonSelectOption key={tz} value={tz}>
                    {tz.replace('_', ' ')}
                    {tz === deviceTimezone() ? ` (${t('prefs.device')})` : ''}
                  </IonSelectOption>
                ))}
              </IonSelect>
            </IonItem>
            <IonItem>
              <IonToggle
                checked={settings.discreet}
                onIonChange={(e) => updateSettings({ discreet: e.detail.checked })}
              >
                <IonLabel>
                  {t('prefs.discreet')}
                  <p className="muted" style={{ whiteSpace: 'normal' }}>
                    {t('prefs.discreetHelp')}
                  </p>
                </IonLabel>
              </IonToggle>
            </IonItem>
            <IonItem>
              <IonToggle
                checked={settings.showPercentages}
                onIonChange={(e) => updateSettings({ showPercentages: e.detail.checked })}
              >
                {t('preferences.showPercentages')}
              </IonToggle>
            </IonItem>
          </IonList>

          {/* ----- Tableau de bord ----- */}
          <IonList inset className="settings-list">
            <IonListHeader>{t('prefs.dashboard')}</IonListHeader>
            {WIDGETS.map((w) => (
              <IonItem key={w}>
                <IonToggle
                  checked={settings.widgets[w]}
                  onIonChange={(e) => updateSettings({ widgets: { ...settings.widgets, [w]: e.detail.checked } })}
                >
                  {t(`widgets.${w}`)}
                </IonToggle>
              </IonItem>
            ))}
            <IonItem>
              <IonInput
                label={t('prefs.goal', { currency: settings.currency })}
                inputmode="decimal"
                placeholder={t('prefs.goalPlaceholder')}
                value={goal}
                onIonInput={(e) => setGoal(String(e.detail.value ?? ''))}
                onIonBlur={saveGoal}
              />
            </IonItem>
          </IonList>

          {/* ----- Données ----- */}
          <IonList inset className="settings-list">
            <IonListHeader>{t('prefs.data')}</IonListHeader>
            <IonItem>
              <IonLabel>{t('prefs.dataSource')}</IonLabel>
            </IonItem>
            <div className="ion-padding-horizontal" style={{ paddingBottom: 10 }}>
              <IonSegment
                value={settings.dataMode}
                onIonChange={(e) => updateSettings({ dataMode: e.detail.value as DataMode })}
              >
                <IonSegmentButton value="demo">
                  <IonLabel>{t('prefs.modes.demo')}</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="live" disabled={!liveModeAvailable}>
                  <IonLabel>{t('prefs.modes.live')}</IonLabel>
                </IonSegmentButton>
              </IonSegment>
            </div>
          </IonList>
          <p className="settings-hint">{liveModeAvailable ? t('prefs.liveHelp') : t('prefs.liveUnavailable')}</p>

          <div className="ion-padding-horizontal">
            <IonButton
              expand="block"
              shape="round"
              fill="outline"
              onClick={async () => {
                await loadSamplePortfolio();
                showToast(t('prefs.sampleLoaded'), 'success');
              }}
            >
              {t('dashboard.loadSample')}
            </IonButton>
            <IonButton
              expand="block"
              fill="clear"
              color="danger"
              disabled={!data?.transactions.length}
              onClick={confirmClear}
            >
              {t('prefs.clear')}
            </IonButton>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Preferences;
