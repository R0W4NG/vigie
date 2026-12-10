import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import en from './en.json';
import fr from './fr.json';

// Même configuration que dans les exercices 5 et 6.
// Une fois connecté, c'est le réglage "Langue" de l'utilisateur qui s'applique.
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      fr: { translation: fr },
      en: { translation: en },
    },
    supportedLngs: ['fr', 'en'],
    load: 'languageOnly',
    fallbackLng: 'fr',
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false, // React protège déjà contre le XSS
    },
  });

export default i18n;
