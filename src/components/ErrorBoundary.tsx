import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

import i18n from '../i18n';

/**
 * Filet de sécurité : si un écran plante, on affiche un message clair
 * au lieu d'une page blanche, avec un bouton pour relancer l'application.
 * (Les "error boundaries" doivent encore être des composants classe en React.)
 */
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erreur dans un écran Vigie', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="v-empty" role="alert" style={{ paddingTop: '30vh' }}>
        <h3>{i18n.t('errors.crashTitle')}</h3>
        <p>{i18n.t('errors.crashText')}</p>
        <button type="button" className="v-crash-button" onClick={() => window.location.reload()}>
          {i18n.t('errors.reload')}
        </button>
      </div>
    );
  }
}

export default ErrorBoundary;
