import React from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
// On initialise les traductions AVANT d'afficher l'application (comme dans l'exercice 6)
import './i18n';

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
