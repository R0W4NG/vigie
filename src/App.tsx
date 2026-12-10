import {
  IonApp,
  IonIcon,
  IonLabel,
  IonRouterOutlet,
  IonSpinner,
  IonTabBar,
  IonTabButton,
  IonTabs,
  IonToast,
  setupIonicReact,
} from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { briefcase, home, newspaper, settings as settingsIcon, trendingUp } from 'ionicons/icons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, Route, useNavigate } from 'react-router-dom';

import ErrorBoundary from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Dashboard from './pages/dashboard/Dashboard';
import Compare from './pages/markets/Compare';
import Markets from './pages/markets/Markets';
import StockDetail from './pages/markets/StockDetail';
import News from './pages/news/News';
import Portfolio from './pages/portfolio/Portfolio';
import PositionDetail from './pages/portfolio/PositionDetail';
import TransactionForm from './pages/portfolio/TransactionForm';
import About from './pages/settings/About';
import AlertForm from './pages/settings/AlertForm';
import Alerts from './pages/settings/Alerts';
import ContentSettings from './pages/settings/ContentSettings';
import Learn from './pages/settings/Learn';
import NotificationSettings from './pages/settings/NotificationSettings';
import Preferences from './pages/settings/Preferences';
import Profile from './pages/settings/Profile';
import Settings from './pages/settings/Settings';
import Simulator from './pages/settings/Simulator';
import { onNotificationTap } from './services/notifications';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

/* Thème sombre piloté par l'application (réglage clair / sombre / système) */
import '@ionic/react/css/palettes/dark.class.css';

/* Theme variables */
import './theme/variables.css';
import './theme/global.css';

setupIonicReact({ mode: 'ios' });

/** Quand on touche une notification, on ouvre l'écran correspondant */
const NotificationBridge = () => {
  const navigate = useNavigate();
  useEffect(() => {
    const listener = onNotificationTap((route) => navigate(route));
    return () => {
      listener.then((l) => l.remove());
    };
  }, [navigate]);
  return null;
};

/** Application principale (utilisateur connecté) : barre de navigation à 5 onglets */
const MainTabs = () => {
  const { t } = useTranslation();
  return (
    <IonTabs>
      <IonRouterOutlet>
        {/* Onglet Accueil */}
        <Route path="/dashboard" element={<Dashboard />} />

        {/* Onglet Portefeuille : les sous-pages commencent par /portfolio pour garder l'onglet actif */}
        <Route path="/portfolio" element={<Portfolio />} />
        <Route path="/portfolio/position/:symbol" element={<PositionDetail />} />
        <Route path="/portfolio/transaction/new" element={<TransactionForm />} />
        <Route path="/portfolio/transaction/:id" element={<TransactionForm />} />

        {/* Onglet Marchés */}
        <Route path="/markets" element={<Markets />} />
        <Route path="/markets/stock/:symbol" element={<StockDetail />} />
        <Route path="/markets/compare" element={<Compare />} />

        {/* Onglet Actualités */}
        <Route path="/news" element={<News />} />

        {/* Onglet Réglages */}
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/profile" element={<Profile />} />
        <Route path="/settings/notifications" element={<NotificationSettings />} />
        <Route path="/settings/content" element={<ContentSettings />} />
        <Route path="/settings/preferences" element={<Preferences />} />
        <Route path="/settings/alerts" element={<Alerts />} />
        <Route path="/settings/alerts/new" element={<AlertForm />} />
        <Route path="/settings/alerts/:id" element={<AlertForm />} />
        <Route path="/settings/simulator" element={<Simulator />} />
        <Route path="/settings/learn" element={<Learn />} />
        <Route path="/settings/about" element={<About />} />

        {/* Toute autre adresse (dont /login après connexion) → tableau de bord */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </IonRouterOutlet>

      <IonTabBar slot="bottom">
        <IonTabButton tab="dashboard" href="/dashboard">
          <IonIcon aria-hidden="true" icon={home} />
          <IonLabel>{t('tabs.dashboard')}</IonLabel>
        </IonTabButton>
        <IonTabButton tab="portfolio" href="/portfolio">
          <IonIcon aria-hidden="true" icon={briefcase} />
          <IonLabel>{t('tabs.portfolio')}</IonLabel>
        </IonTabButton>
        <IonTabButton tab="markets" href="/markets">
          <IonIcon aria-hidden="true" icon={trendingUp} />
          <IonLabel>{t('tabs.markets')}</IonLabel>
        </IonTabButton>
        <IonTabButton tab="news" href="/news">
          <IonIcon aria-hidden="true" icon={newspaper} />
          <IonLabel>{t('tabs.news')}</IonLabel>
        </IonTabButton>
        <IonTabButton tab="settings" href="/settings">
          <IonIcon aria-hidden="true" icon={settingsIcon} />
          <IonLabel>{t('tabs.settings')}</IonLabel>
        </IonTabButton>
      </IonTabBar>
    </IonTabs>
  );
};

/** Écrans accessibles sans être connecté */
const AuthRoutes = () => (
  <IonRouterOutlet>
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route path="*" element={<Navigate to="/login" replace />} />
  </IonRouterOutlet>
);

const Shell = () => {
  const { booting, user, toast, dismissToast } = useApp();

  if (booting) {
    return (
      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <IonSpinner name="crescent" />
      </div>
    );
  }

  return (
    <IonReactRouter>
      <NotificationBridge />
      {/* Comme dans l'exercice 6 : sans utilisateur connecté, on ne montre que le login */}
      {user ? <MainTabs /> : <AuthRoutes />}
      <IonToast
        isOpen={!!toast}
        message={toast?.message}
        color={toast?.color}
        duration={4000}
        position="top"
        onDidDismiss={dismissToast}
      />
    </IonReactRouter>
  );
};

const App: React.FC = () => (
  <IonApp>
    <ErrorBoundary>
      <AppProvider>
        <Shell />
      </AppProvider>
    </ErrorBoundary>
  </IonApp>
);

export default App;
