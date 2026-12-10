import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonPage,
  IonSelect,
  IonSelectOption,
  IonText,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from '@ionic/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useApp } from '../../context/AppContext';
import { useFormat } from '../../hooks/useFormat';
import type { User } from '../../models/types';
import { validateEmail, validatePassword } from '../../services/auth';
import './Settings.css';

const errorKey = (err: unknown) =>
  err instanceof Error && err.message.startsWith('auth.') ? err.message : 'errors.unknown';

/** Compte : profil, mot de passe, déconnexion, suppression du compte */
const Profile: React.FC = () => {
  const { t } = useTranslation();
  const [presentAlert] = useIonAlert();
  const { user, updateProfile, changePassword, logout, deleteAccount, showToast } = useApp();
  const f = useFormat();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [profile, setProfile] = useState<User['investorProfile']>(user?.investorProfile ?? 'beginner');
  const [profileError, setProfileError] = useState('');

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwError, setPwError] = useState('');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return setProfileError('auth.errors.required');
    if (!validateEmail(email)) return setProfileError('auth.errors.emailFormat');
    try {
      await updateProfile({ displayName: displayName.trim(), email: email.trim(), investorProfile: profile });
      setProfileError('');
      showToast(t('profile.saved'), 'success');
    } catch (err) {
      setProfileError(errorKey(err));
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePassword(next)) return setPwError('auth.errors.passwordWeak');
    if (next !== confirm) return setPwError('auth.errors.passwordMismatch');
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setPwError('');
      showToast(t('profile.passwordChanged'), 'success');
    } catch (err) {
      setPwError(errorKey(err));
    }
  };

  const confirmDelete = () =>
    presentAlert({
      header: t('profile.deleteTitle'),
      message: t('profile.deleteText'),
      buttons: [
        { text: t('common.cancel'), role: 'cancel' },
        { text: t('profile.deleteConfirm'), role: 'destructive', handler: () => void deleteAccount() },
      ],
    });

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings" text={t('settings.title')} />
          </IonButtons>
          <IonTitle>{t('settings.account')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width">
          <form className="v-card v-form" onSubmit={saveProfile} noValidate>
            <div className="v-card-header">
              <h2 className="v-card-title">{t('profile.title')}</h2>
            </div>
            <IonInput
              label={t('auth.username')}
              labelPlacement="floating"
              fill="outline"
              value={user?.username}
              disabled
            />
            <IonInput
              label={t('auth.displayName')}
              labelPlacement="floating"
              fill="outline"
              maxlength={40}
              value={displayName}
              onIonInput={(e) => setDisplayName(String(e.detail.value ?? ''))}
            />
            <IonInput
              label={t('auth.emailOptional')}
              labelPlacement="floating"
              fill="outline"
              type="email"
              value={email}
              onIonInput={(e) => setEmail(String(e.detail.value ?? ''))}
            />
            <IonSelect
              label={t('auth.investorProfile')}
              labelPlacement="floating"
              fill="outline"
              interface="popover"
              value={profile}
              onIonChange={(e) => setProfile(e.detail.value)}
            >
              {(['beginner', 'intermediate', 'expert'] as const).map((p) => (
                <IonSelectOption key={p} value={p}>
                  {t(`profiles.${p}`)}
                </IonSelectOption>
              ))}
            </IonSelect>
            {profileError && (
              <IonText color="danger">
                <p className="error">{t(profileError)}</p>
              </IonText>
            )}
            <IonButton type="submit" expand="block" shape="round">
              {t('common.save')}
            </IonButton>
            {user && (
              <p className="muted" style={{ fontSize: '0.75rem', margin: '8px 0 0' }}>
                {t('profile.memberSince', { date: f.date(user.createdAt) })}
              </p>
            )}
          </form>

          <form className="v-card v-form" onSubmit={savePassword} noValidate>
            <div className="v-card-header">
              <h2 className="v-card-title">{t('profile.changePassword')}</h2>
            </div>
            <IonInput
              label={t('profile.currentPassword')}
              labelPlacement="floating"
              fill="outline"
              type="password"
              autocomplete="current-password"
              value={current}
              onIonInput={(e) => setCurrent(String(e.detail.value ?? ''))}
            />
            <IonInput
              label={t('profile.newPassword')}
              labelPlacement="floating"
              fill="outline"
              type="password"
              autocomplete="new-password"
              helperText={t('auth.passwordHelp')}
              value={next}
              onIonInput={(e) => setNext(String(e.detail.value ?? ''))}
            />
            <IonInput
              label={t('auth.confirmPassword')}
              labelPlacement="floating"
              fill="outline"
              type="password"
              autocomplete="new-password"
              value={confirm}
              onIonInput={(e) => setConfirm(String(e.detail.value ?? ''))}
            />
            {pwError && (
              <IonText color="danger">
                <p className="error">{t(pwError)}</p>
              </IonText>
            )}
            <IonButton type="submit" expand="block" shape="round" fill="outline" disabled={!current || !next}>
              {t('profile.changePassword')}
            </IonButton>
          </form>

          <div className="ion-padding-horizontal">
            <IonButton expand="block" shape="round" color="medium" onClick={() => void logout()}>
              {t('profile.logout')}
            </IonButton>
            <IonButton expand="block" fill="clear" color="danger" onClick={confirmDelete}>
              {t('profile.delete')}
            </IonButton>
          </div>
          <p className="settings-hint" style={{ marginTop: 8 }}>
            {t('profile.privacy')}
          </p>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Profile;
