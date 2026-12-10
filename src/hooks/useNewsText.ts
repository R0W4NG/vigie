import { useTranslation } from 'react-i18next';

import type { NewsItem } from '../models/types';

import { useFormat } from './useFormat';

/** Titre et résumé d'une actualité : texte réel (API) ou texte de démonstration traduit */
export const useNewsText = () => {
  const { t } = useTranslation();
  const f = useFormat();
  return (item: NewsItem) => {
    if (item.title) return { title: item.title, summary: item.summary ?? '' };
    const params = {
      ...item.params,
      sector: item.params?.sectorKey ? t(`sectors.${item.params.sectorKey}`) : '',
      // Les dates des données de démo sont au format AAAA-MM-JJ : on les affiche dans la langue choisie
      date: item.params?.date ? f.date(item.params.date) : '',
    };
    return { title: t(`${item.i18nKey}.title`, params), summary: t(`${item.i18nKey}.summary`, params) };
  };
};
