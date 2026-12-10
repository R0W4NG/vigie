import {
  IonButton,
  IonCheckbox,
  IonContent,
  IonInput,
  IonInputPasswordToggle,
  IonPage,
  IonSpinner,
  IonText,
  useIonViewWillEnter,
} from '@ionic/react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';

import { useApp } from '../../context/AppContext';

import AuthLayout from './AuthLayout';

const Login: React.FC = () => {
  const { t } = useTranslation();
  const { login } = useApp();
  const navigate = useNavigate();

  // Comme dans l'exercice 6 : refs sur les IonInput, lues au moment de valider
  const usernameRef = useRef<HTMLIonInputElement>(null);
  const passwordRef = useRef<HTMLIonInputElement>(null);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useIonViewWillEnter(() => {
    if (passwordRef.current) passwordRef.current.value = '';
    setError('');
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const username = String(usernameRef.current?.value ?? '').trim();
    const password = String(passwordRef.current?.value ?? '');
    if (!username || !password) {
      setError('auth.errors.required');
      return;
    }
    setLoading(true);
    try {
      await login(username, password, remember);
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
        <AuthLayout subtitle={t('auth.loginSubtitle')}>
          <form onSubmit={handleSubmit} className="v-form" noValidate>
            <IonInput
              ref={usernameRef}
              label={t('auth.username')}
              labelPlacement="floating"
              fill="outline"
              autocomplete="username"
              autocapitalize="off"
            />
            <IonInput
              ref={passwordRef}
              type="password"
              label={t('auth.password')}
              labelPlacement="floating"
              fill="outline"
              autocomplete="current-password"
            >
              <IonInputPasswordToggle slot="end" />
            </IonInput>
            <IonCheckbox checked={remember} onIonChange={(e) => setRemember(e.detail.checked)} labelPlacement="end">
              {t('auth.remember')}
            </IonCheckbox>
            {error && (
              <IonText color="danger">
                <p className="error" role="alert" style={{ marginTop: 12 }}>
                  {t(error)}
                </p>
              </IonText>
            )}
            <IonButton type="submit" expand="block" shape="round" style={{ marginTop: 18 }} disabled={loading}>
              {loading ? <IonSpinner name="crescent" /> : t('auth.login')}
            </IonButton>
          </form>
          <p className="ion-text-center muted" style={{ marginTop: 18 }}>
            {t('auth.noAccount')} <Link to="/register">{t('auth.createAccount')}</Link>
          </p>
        </AuthLayout>
      </IonContent>
    </IonPage>
  );
};

export default Login;
