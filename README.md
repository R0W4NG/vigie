# Vigie : suivi de portefeuille boursier

Application mobile réalisée pour le **module 335 (Réaliser une application pour mobile)**, avec Ionic React et Capacitor.

Vigie permet de suivre ses investissements en actions : valeur du portefeuille, plus-values, répartition, alertes de prix, notifications d'ouverture des bourses et actualités personnalisées.

> **Vigie est un outil de suivi et d'information.** Il ne donne aucun conseil en investissement et ne recommande jamais d'acheter ou de vendre.

Documents du projet :

| Livrable | Fichier |
| --- | --- |
| 1. Analyse et conception | [docs/01-analyse-conception.md](docs/01-analyse-conception.md) |
| 2. Cahier des charges (PDF pour le professeur) | [docs/Vigie_Cahier_des_charges.pdf](docs/Vigie_Cahier_des_charges.pdf) |
| 3. Application | ce dossier (`src/`, `android/`) |
| 4. Documentation | ce fichier |

---

## 1. Installation

Prérequis :

- **Node.js 20 ou plus** et npm
- **Android Studio** (version 2026.2 ou plus récente, nécessaire pour Capacitor 9 / AGP 9.4) avec un émulateur, par exemple *Medium Phone API 35*

```powershell
cd vigie
npm install
```

Pour le mode réel (facultatif), voir la [section 4](#4-configuration-des-api).

## 2. Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Lance l'application dans le navigateur (http://localhost:5173) |
| `npm run build` | Vérifie les types (TypeScript) et génère la version web dans `dist/` |
| `npm run test:unit` | Lance les 31 tests unitaires (Vitest) |
| `npm run lint` | ESLint + vérification du formatage (Prettier) |
| `npx cap sync android` | Copie `dist/` et les plugins dans le projet Android |
| `npx cap open android` | Ouvre le projet dans Android Studio (bouton ▶ pour l'émulateur) |

Cycle complet pour tester sur l'émulateur Android :

```powershell
npm run build
```

```powershell
npx cap sync android
```

```powershell
npx cap open android
```

Si `npx cap open android` ne trouve pas Android Studio (installation dans `Android Studio1`, comme sur le poste de développement), définir une fois la variable :

```powershell
[Environment]::SetEnvironmentVariable('CAPACITOR_ANDROID_STUDIO_PATH', 'C:\Program Files\Android\Android Studio1\bin\studio64.exe', 'User')
```

Compiler l'APK sans ouvrir Android Studio (le JDK fourni avec Android Studio est utilisé) :

```powershell
cd android; $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio1\jbr'; .\gradlew assembleDebug
```

L'APK se trouve ensuite dans `android/app/build/outputs/apk/debug/app-debug.apk` (on peut le glisser sur l'émulateur pour l'installer).

### Premier lancement

1. Créer un compte (il est enregistré **uniquement sur l'appareil**).
2. Laisser cochée l'option « Commencer avec un portefeuille d'exemple » pour découvrir l'application avec 9 positions fictives, ou la décocher pour partir de zéro.
3. Sur Android, accepter l'autorisation des notifications (Android 13 et plus la demande au premier besoin).

## 3. Technologies et dépendances

| Domaine | Choix | Pourquoi |
| --- | --- | --- |
| Interface | **Ionic React 9** (mode iOS), React 19, TypeScript | Composants mobiles du cours, barre d'onglets, thème clair/sombre |
| Navigation | `@ionic/react-router` + `react-router-dom` 6 | Onglets avec sous-pages (comme l'exercice 4-5) |
| Natif | **Capacitor 9** | Même code pour le web et Android |
| Stockage | `@capacitor/preferences` | Comptes, portefeuille et réglages sur l'appareil (comme l'exercice 6) |
| Notifications | `@capacitor/local-notifications` | Vraies notifications planifiées (ouverture des bourses, alertes, résumé) |
| Cycle de vie | `@capacitor/app` | Rafraîchir les cours quand on revient dans l'application |
| Traductions | `i18next`, `react-i18next`, `i18next-browser-languagedetector` | Français / anglais (comme les exercices 5 et 6) |
| Requêtes HTTP | `axios` | Appels aux API (comme l'exercice 2) |
| Graphiques | `recharts` (+ `react-is`) | Courbes interactives, anneau de répartition, barres |
| Sécurité | Web Crypto (intégré au navigateur) | Hachage PBKDF2 des mots de passe, sans dépendance externe |
| Qualité | Vitest, ESLint, Prettier, Playwright | Tests unitaires, règles React Hooks, formatage |

### Organisation du code

```
src/
  models/types.ts         Types partagés (Transaction, Position, Alerte…)
  data/                   Bourses (horaires, jours fériés), univers d'actions, réglages par défaut
  services/               Logique sans interface (testée) :
    portfolio.ts            PRU, plus-values, répartition, validation des opérations
    marketHours.ts          Ouverture des bourses : fuseaux, jours fériés, pause de midi
    alerts.ts               Évaluation des alertes de prix
    notifications.ts        Planification des notifications locales
    news.ts                 Fil d'actualités personnalisé, limite des contenus sponsorisés
    fx.ts                   Taux de change BCE (Frankfurter)
    auth.ts                 Comptes locaux, PBKDF2
    market/                 Fournisseurs de cours : démo (fictif) et Finnhub (réel)
  context/AppContext.tsx  État global (Context + useReducer), sauvegarde, rafraîchissement
  hooks/                  Mise en forme (devise, langue, fuseau), historiques, couleurs des graphiques
  components/             Éléments réutilisables (lignes d'action, graphiques, cartes)
  pages/                  Écrans : auth, dashboard, portfolio, markets, news, settings
  i18n/                   Traductions fr.json / en.json
```

## 4. Configuration des API

| Service | Utilisation | Clé ? | État |
| --- | --- | --- | --- |
| **Frankfurter** (`api.frankfurter.dev`, données de la Banque centrale européenne) | Taux de change CHF / EUR / USD / GBP / JPY | Non | Actif d'office, cache de 6 h, taux de secours étiquetés si hors ligne |
| **Finnhub** (`finnhub.io`) | Cours réels, recherche, profil d'entreprise, actualités, dates de résultats | Oui (gratuite) | Facultatif : sans clé, seul le mode démo est proposé |

Activer le mode réel :

1. Créer une clé gratuite sur https://finnhub.io/register
2. Copier `.env.example` en `.env` et renseigner `VITE_FINNHUB_API_KEY`
3. Relancer `npm run dev` (ou `npm run build` + `npx cap sync android`)
4. Dans l'application : **Réglages › Préférences › Source des cours › Réel (Finnhub)**

Le fichier `.env` est exclu de Git (`.gitignore`). Attention : une clé `VITE_…` est intégrée dans l'application compilée. Pour une vraie publication, il faut passer par un petit serveur proxy qui ajoute la clé, et renseigner son adresse dans `VITE_FINNHUB_BASE_URL`.

## 5. Ce qui est opérationnel

- **Comptes** : inscription, connexion, « rester connecté », modification du profil, changement de mot de passe, déconnexion, suppression du compte. Mot de passe haché (PBKDF2, 100 000 itérations, sel aléatoire), message d'erreur générique à la connexion.
- **Tableau de bord** : valeur totale, capital investi, plus-/moins-value, gain total, variation du jour, graphique interactif 1J / 1S / 1M / 1A / Max, objectif, meilleures et moins bonnes positions, répartition, statut des bourses, dernières opérations, alertes de concentration. Blocs personnalisables, mode discret (montants masqués).
- **Portefeuille** : ajout, modification et suppression d'achats, ventes et dividendes ; PRU frais compris ; plus-values latentes et réalisées ; tri ; historique filtrable ; statistiques (frais, dividendes par mois, gains réalisés par année, positions clôturées) ; validation (pas de vente supérieure à la quantité détenue, pas de date future, etc.).
- **Multi-devises** : actions en CHF, EUR, USD, GBP, JPY, totaux convertis dans la devise choisie (CHF, EUR ou USD).
- **Marchés** : recherche par nom ou symbole (insensible aux accents), favoris, classements hausses/baisses, filtre par secteur, fiche action (graphique, informations, position, agenda), comparaison de 2 à 4 actions en %.
- **Bourses** : SIX, Euronext, Xetra, Londres, New York, Tokyo, avec horaires locaux, pause de midi à Tokyo, jours fériés calculés par règles (Pâques, « 3e lundi de janvier », jours fériés japonais, reports US/UK), conversion automatique dans le fuseau de l'utilisateur, heure d'été comprise.
- **Notifications réelles (Android)** : ouverture des bourses choisies (14 jours planifiés à l'avance, uniquement les jours de cotation), alertes de prix, résumé du vendredi, canaux Android séparés, notification de test immédiate, ouverture du bon écran quand on touche la notification.
- **Alertes de prix** : prix au-dessus / en dessous, hausse / baisse du jour en %, gain / perte de la position par rapport au PRU ; fréquence (une fois, max. 1 par jour, max. 1 par heure). Messages purement informatifs.
- **Actualités** : fil personnalisé (entreprises possédées et suivies en premier), catégories activables, détail avec lien vers la source, agenda (dividendes, résultats, banques centrales). Contenus sponsorisés désactivés par défaut, toujours étiquetés « Sponsorisé », au maximum un tous les cinq articles.
- **Réglages** : compte, notifications, actualités et publicité, devise, langue, thème (système / clair / sombre), fuseau horaire, blocs de l'accueil, objectif, source des données, effacement du portefeuille.
- **Outils** : simulateur d'intérêts composés, fiches « Apprendre » (PRU, dividende, diversification, risque de change…).
- **Robustesse** : erreurs réseau affichées sans bloquer l'application (derniers cours conservés), écran d'erreur au lieu d'une page blanche, données migrées automatiquement si une version future ajoute un réglage.

### Données fictives

En **mode démo** (par défaut), les cours, l'historique, les actualités et l'agenda sont **générés par l'application**. Les noms d'entreprises sont réels, mais **pas les prix**. Ces données sont toujours signalées par le badge **DÉMO** ou **Fictif**. Les taux de change, eux, sont réels (BCE).

## 6. Limites connues et ce qui demande une configuration externe

| Sujet | Limite | Solution prévue |
| --- | --- | --- |
| Clé Finnhub | Nécessaire pour les cours réels | Voir la section 4 |
| Formule gratuite Finnhub | Cours réels surtout pour les actions américaines, **pas d'historique** : le graphique du portefeuille utilise alors les valeurs enregistrées chaque jour par l'application | Formule payante ou autre fournisseur, sans changer les écrans (interface `MarketDataProvider`) |
| Alertes de prix | Vérifiées toutes les 60 s **tant que l'application est ouverte** (ou vient d'être mise en arrière-plan) | Serveur + notifications push (Firebase Cloud Messaging) en version 2 |
| Notifications d'ouverture | Planifiées 14 jours à l'avance ; replanifiées à chaque ouverture de l'application | Rouvrir l'application au moins toutes les deux semaines |
| Heure exacte (Android 12+) | Sans l'autorisation « Alarmes et rappels », Android peut décaler les notifications de quelques minutes | Bouton « Autoriser l'heure exacte » dans Réglages › Notifications |
| Demi-journées de bourse | Non gérées (ex. veille de Noël à New York) ; fermetures exceptionnelles à ajouter dans `EXCEPTIONAL_CLOSURES` (`src/data/markets.ts`) | Calendrier officiel via une API en version 2 |
| Taux de change historiques | Les statistiques passées sont converties au taux **actuel** | Historique des taux BCE |
| Comptes | Stockés sur l'appareil uniquement (pas de synchronisation entre appareils) | Serveur d'authentification en version 2 |
| iOS | Non testé (pas de Mac) ; le code est compatible Capacitor iOS | `npx cap add ios` sur macOS |
| Publicité | Les contenus sponsorisés sont des **exemples** : aucune régie publicitaire n'est connectée | Contrat avec un partenaire |

## 7. Sécurité et confidentialité

- Mots de passe : jamais stockés en clair, empreinte PBKDF2-SHA-256 (100 000 itérations) avec un sel aléatoire par compte.
- Données personnelles (profil, portefeuille, alertes) : uniquement sur l'appareil, dans les préférences de l'application.
- Seuls les **symboles** d'actions sont envoyés aux fournisseurs de cours ; aucune donnée personnelle ne quitte l'appareil.
- Toutes les saisies sont validées (nom d'utilisateur, e-mail, mot de passe, quantités, prix, dates, seuils).
- La clé d'API est lue depuis `.env`, jamais écrite dans le code source.
- Mentions « pas un conseil en investissement » sur chaque écran financier ; les alertes et classements restent informatifs.
