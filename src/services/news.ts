import type { NewsItem, Settings } from '../models/types';

// ============================================================================
// Fil d'actualités personnalisé.
// 1. On retire les catégories désactivées par l'utilisateur.
// 2. On retire les contenus sponsorisés si l'utilisateur les a refusés.
// 3. On classe : entreprises possédées > liste de surveillance > le reste, puis par date.
// 4. On limite la publicité : au maximum 1 contenu sponsorisé tous les 5 articles.
// ============================================================================

const SPONSOR_SPACING = 5;

export const relevance = (item: NewsItem, owned: Set<string>, watched: Set<string>) => {
  if (item.symbols.some((s) => owned.has(s))) return 3;
  if (item.symbols.some((s) => watched.has(s))) return 2;
  return 0;
};

export const buildFeed = (items: NewsItem[], settings: Settings, ownedSymbols: string[], watchlist: string[]) => {
  const owned = new Set(ownedSymbols);
  const watched = new Set(watchlist);
  const allowSponsored = settings.adsEnabled && settings.sponsored;

  const visible = items.filter((item) => {
    if (!settings.newsCategories[item.category]) return false;
    if (item.sponsored && !allowSponsored) return false;
    return true;
  });

  // Tri : pertinence (par tranche de 24 h, pour ne pas enterrer les nouvelles récentes), puis date
  const editorial = visible
    .filter((i) => !i.sponsored)
    .sort((a, b) => {
      const dayA = Math.floor(a.datetime / 86400000);
      const dayB = Math.floor(b.datetime / 86400000);
      if (dayA !== dayB) return dayB - dayA;
      const r = relevance(b, owned, watched) - relevance(a, owned, watched);
      return r !== 0 ? r : b.datetime - a.datetime;
    });
  const sponsored = visible.filter((i) => i.sponsored);

  const feed: NewsItem[] = [];
  editorial.forEach((item, i) => {
    feed.push(item);
    if ((i + 1) % SPONSOR_SPACING === 0 && sponsored.length > 0) feed.push(sponsored.shift()!);
  });
  // S'il y a peu d'articles, un seul contenu sponsorisé à la fin
  if (feed.length < SPONSOR_SPACING && sponsored.length > 0 && editorial.length > 0) feed.push(sponsored[0]);
  return feed;
};
