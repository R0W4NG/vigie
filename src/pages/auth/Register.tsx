import {
  IonButton,
  IonCheckbox,
  IonContent,
  IonInput,
  IonInputPasswordToggle,
  IonPage,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
} from '@ionic/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';

import { useApp } from '../../context/AppContext';
import type { User } from '../../models/types';
import { validateEmail, validatePassword, validateUsername } from '../../services/auth';

import AuthLayout from './AuthLayout';

const Register: React.FC = () => {
  const { t } = useTranslation();
  const { register } = useApp();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username: '',
    displayName: '',
    email: '',
    password: '',
    confirm: '',
    investorProfile: 'beginner' as User['investorProfile'],
  });
  const [withSample, setWithSample] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (key: keyof typeof form) => (e: CustomEvent) =>
    setForm((f) => ({ ...f, [key]: String((e.detail as { value?: string }).value ?? '') }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Validation côté application avant toute sauvegarde
    if (!form.username || !form.password || !form.confirm) return setError('auth.errors.required');
    if (!validateUsername(form.username)) return setError('auth.errors.usernameFormat');
    if (!validateEmail(form.email)) return setError('auth.errors.emailFormat');
    if (!validatePassword(form.password)) return setError('auth.errors.passwordWeak');
    if (form.password !== form.confirm) return setError('auth.errors.passwordMismatch');

    setLoading(true);
    try {
      await register(form, true, withSample);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error && err.message.startsWith('auth.') ? err.message : 'errors.unknown');
    } finally {
      setLoading(false);
    }
  };

  return (
    <IonPage>
      <IonContent fullscreen>
        <AuthLayout subtitle={t('auth.registerSubtitle')}>
          <form onSubmit={handleSubmit} className="v-form" noValidate>
            <IonInput
              label={t('auth.username')}
              labelPlacement="floating"
              fill="outline"
              value={form.username}
              onIonInput={set('username')}
              helperText={t('auth.usernameHelp')}
              autocapitalize="off"
              autocomplete="username"
            />
            <IonInput
              label={t('auth.displayName')}
              labelPlacement="floating"
              fill="outline"
              value={form.displayName}
              onIonInput={set('displayName')}
              autocomplete="name"
            />
            <IonInput
              type="email"
              label={t('auth.emailOptional')}
              labelPlacement="floating"
              fill="outline"
              value={form.email}
              onIonInput={set('email')}
              autocomplete="email"
            />
            <IonSelect
              label={t('auth.investorProfile')}
              labelPlacement="floating"
              fill="outline"
              interface="popover"
              value={form.investorProfile}
              onIonChange={set('investorProfile')}
            >
              <IonSelectOption value="beginner">{t('profiles.beginner')}</IonSelectOption>
              <IonSelectOption value="intermediate">{t('profiles.intermediate')}</IonSelectOption>
              <IonSelectOption value="expert">{t('profiles.expert')}</IonSelectOption>
            </IonSelect>
            <IonInput
              type="password"
              label={t('auth.password')}
              labelPlacement="floating"
              fill="outline"
              value={form.password}
              onIonInput={set('password')}
              helperText={t('auth.passwordHelp')}
              autocomplete="new-password"
            >
              <IonInputPasswordToggle slot="end" />
            </IonInput>
            <IonInput
              type="password"
              label={t('auth.confirmPassword')}
              labelPlacement="floating"
              fill="outline"
              value={form.confirm}
              onIonInput={set('confirm')}
              autocomplete="new-password"
            >
              <IonInputPasswordToggle slot="end" />
            </IonInput>
            <IonCheckbox
              checked={withSample}
              onIonChange={(e) => setWithSample(e.detail.checked)}
              labelPlacement="end"
              justify="start"
            >
              <span style={{ whiteSpace: 'normal' }}>{t('auth.withSample')}</span>
            </IonCheckbox>
            {error && (
              <IonText color="danger">
                <p className="error" role="alert" style={{ marginTop: 12 }}>
                  {t(error)}
                </p>
              </IonText>
            )}
            <IonButton type="submit" expand="block" shape="round" style={{ marginTop: 18 }} disabled={loading}>
              {loading ? <IonSpinner name="crescent" /> : t('auth.createAccount')}
            </IonButton>
          </form>
          <p className="ion-text-center muted" style={{ marginTop: 18 }}>
            {t('auth.haveAccount')} <Link to="/login">{t('auth.login')}</Link>
          </p>
        </AuthLayout>
      </IonContent>
    </IonPage>
  );
};

export default Register;
