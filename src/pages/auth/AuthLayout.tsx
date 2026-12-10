import { IonButton, IonIcon } from '@ionic/react';
import { eyeOutline } from 'ionicons/icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import './Auth.css';

/** Mise en page commune aux écrans de connexion et d'inscription */
const AuthLayout: React.FC<{ subtitle: string; children: ReactNode }> = ({ subtitle, children }) => {
  const { t, i18n } = useTranslation();
  const switchLang = () => i18n.changeLanguage(i18n.resolvedLanguage === 'fr' ? 'en' : 'fr');

  return (
    <div className="auth">
      <div className="auth-hero">
        <IonButton fill="clear" size="small" className="auth-lang" onClick={switchLang}>
          {t('auth.switchLang')}
        </IonButton>
        <div className="auth-logo">
          <IonIcon icon={eyeOutline} />
        </div>
        <h1>Vigie</h1>
        <p>{t('auth.tagline')}</p>
      </div>
      <div className="auth-card">
        <p className="auth-subtitle">{subtitle}</p>
        {children}
      </div>
      <p className="v-disclaimer">{t('common.disclaimer')}</p>
    </div>
  );
};

export default AuthLayout;
