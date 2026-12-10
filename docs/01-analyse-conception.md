# Vigie — Livrable 1 : Analyse et conception

> *Vigie* : celui qui monte au mât pour surveiller l'horizon.
> L'application surveille ton portefeuille et les marchés pour toi, et te prévient au bon moment.

---

## 1. Analyse des exercices réalisés en cours (module 335)

| Exercice | Notions apprises | Réutilisation dans Vigie |
|---|---|---|
| **ex1** – Projet Ionic React | Structure Ionic + Vite + Capacitor, `IonPage`, `IonHeader`, `IonContent` | Base de chaque écran |
| **ex2** – Météo (API) | `axios`, appel d'API avec clé, interfaces TypeScript pour les données, **cache localStorage** d'1 h, `IonInput`, `IonSelect`, `IonToggle`, `IonCheckbox` | Service de cours boursiers (Finnhub) avec cache, formulaires de réglages |
| **ex3** – Galerie | Composants réutilisables avec props, `IonGrid`/`IonRow`/`IonCol` responsive, données dans `data/` | Composants `StatCard`, `PositionItem`… ; grille du dashboard |
| **ex4** – Notes | **State remonté dans `App`**, fonctions passées en props, routes avec paramètre `/note/:id`, `useParams`, `IonBackButton`, sauvegarde localStorage | Fiche action `/stock/:symbol`, détail de position, ajout d'opérations |
| **ex4_5** – Onglets | `IonTabs` + `IonTabBar` (barre de navigation inférieure), un seul `IonRouterOutlet` | Navigation principale à 5 onglets |
| **ex5** – Traduction | `i18next`, `react-i18next`, détection de langue, fichiers JSON FR/EN | Application entièrement bilingue FR/EN |
| **ex6** – Login | `@capacitor/preferences` (stockage natif), comptes multiples, **mots de passe hachés** (SHA-256), route protégée (`Navigate`), `useRef` sur les `IonInput`, `useIonViewWillEnter` | Comptes locaux sécurisés (amélioré : PBKDF2 + sel), données isolées par utilisateur |
| **ex7** – Géolocalisation | Plugin Capacitor natif, permissions Android, gestion d'erreurs, `Capacitor.isNativePlatform()` | Plugin **Local Notifications** (permissions, natif vs web) |
| **ex8** – Caméra | Plugin natif, `IonSelect`, `@ionic/pwa-elements` pour le web | Même logique "natif / fallback web" |
| **ex9** – Capteurs | Listeners (`addListener` / `remove`), `useEffect` avec nettoyage, `useRef` pour éviter les déclenchements multiples | Rafraîchissement périodique des cours, anti-spam des alertes |

**Constat :** on garde **exactement la même pile** (Ionic React 9, Capacitor 9, React Router 6, Vite, TypeScript).
Le projet utilise **TypeScript** (comme ex1–4 et ex7–9) : pour une application qui fait des calculs financiers, le typage évite beaucoup d'erreurs (ex. confondre un prix et une quantité).

---

## 2. Concept définitif

**Vigie** est une application mobile de suivi de portefeuille boursier, pensée pour les débutants comme pour les investisseurs expérimentés.

- **Un seul endroit** pour voir la valeur de ses placements, ses gains et ses pertes.
- **Des alertes et notifications utiles** : ouverture des bourses (avec horaires, jours fériés et fuseaux horaires), prix cible, seuil de perte, forte variation.
- **Des informations triées pour soi** : actualités des entreprises que l'on possède, dividendes, résultats, agenda économique, avec des préférences par catégorie.
- **Informative, jamais prescriptive** : l'application montre des faits ("AAPL a baissé de 6 % aujourd'hui"), elle ne dit jamais "vendez" ou "achetez".

**Public cible** : particuliers qui investissent en bourse (débutants → expérimentés), principalement en Suisse et en Europe, avec des actions sur plusieurs places boursières (SIX, Europe, USA, Asie).

**Problèmes résolus :**
1. Les positions sont éparpillées entre plusieurs courtiers → Vigie les centralise.
2. On ne sait pas toujours *quand* les marchés ouvrent (fuseaux, jours fériés) → notifications d'ouverture fiables.
3. On rate des mouvements importants → alertes personnalisées.
4. Trop d'informations financières → fil d'actualités filtré selon son portefeuille.
5. On ne voit pas les risques → détection de concentration excessive (une entreprise / un secteur / un pays).

---

## 3. Fonctionnalités

### Fonctionnalités principales (V1)
| Domaine | Contenu |
|---|---|
| **Compte** | Inscription / connexion locale, mot de passe haché (PBKDF2 + sel), profil modifiable, données séparées par utilisateur, déconnexion |
| **Tableau de bord** | Valeur totale, capital investi, gain/perte, performance %, graphique d'évolution (1J / 1S / 1M / 1A / Tout), répartition, meilleures et pires actions, dernières opérations, statut des marchés. **Personnalisable** (afficher / masquer chaque bloc) |
| **Portefeuille** | Ajout d'achat / vente / dividende, modification et suppression d'opérations, quantité, prix, frais, calcul automatique du PRU (prix de revient unitaire), gains latents et réalisés, répartition par entreprise / secteur / pays |
| **Marchés** | Recherche par nom ou symbole, fiche entreprise (graphique, infos, secteur, pays), favoris (liste de surveillance), classements hausses / baisses, secteurs, **comparateur** de 2–3 actions |
| **Alertes** | Prix cible (hausse), seuil minimum (baisse), variation en % sur la journée, perte en % sur une position (risque), fréquence (une fois / une fois par jour / à chaque fois, max 1 par heure) |
| **Ouverture des marchés** | SIX (Suisse), Euronext Paris, Xetra (Allemagne), Londres, New York, Tokyo : horaires locaux, fuseaux, jours fériés calculés (dont Pâques), fermetures exceptionnelles. **Vraies notifications natives** programmées sur le téléphone |
| **Actualités** | Fil personnalisé (entreprises du portefeuille en premier), catégories (général, portefeuille, dividendes, économie, opportunités, éducation, partenaires, offres courtiers), **contenus sponsorisés toujours étiquetés** |
| **Historique & statistiques** | Achats, ventes, dividendes reçus, gains/pertes réalisés, évolution du capital investi, graphiques |
| **Paramètres** | Profil, notifications (globales, hausse, baisse, marchés, dividendes, actus), annonces et catégories, sponsorisé on/off, devise (CHF / EUR / USD), langue (FR / EN), thème (clair / sombre / système), fuseau horaire, préférences d'affichage |

### Fonctionnalités secondaires (V1, plus légères)
- **Calendrier** : dividendes, publications de résultats, événements économiques (banques centrales, inflation…).
- **Détection de concentration** : avertissement si une entreprise > 25 % ou un secteur > 40 % du portefeuille.
- **Mode discret** : masque tous les montants d'un geste (utile en public).
- **Simulateur de rendement** : capital de départ + versement mensuel + rendement annuel → valeur future (intérêts composés).
- **Objectif financier** : un objectif de valeur avec barre de progression sur le dashboard.
- **Espace pédagogique** : petites fiches (PRU, dividende, diversification, ETF, volatilité…).
- **Récapitulatif hebdomadaire** : notification chaque vendredi soir.

### Écarté volontairement (pour ne pas surcharger)
Trading réel, chat/communauté, cryptomonnaies, analyse technique avancée (indicateurs), synchronisation automatique avec les courtiers.

---

## 4. Technologies

| Technologie | Statut | Rôle |
|---|---|---|
| Ionic React 9 + React 19 | vu en cours | Interface mobile |
| Capacitor 9 + Android Studio | vu en cours | Application Android native |
| React Router 6 (`IonReactRouter`, `IonTabs`) | vu en cours | Navigation |
| TypeScript | vu en cours | Typage, fiabilité des calculs |
| `@capacitor/preferences` | vu en cours (ex6) | Stockage local des comptes et du portefeuille |
| `i18next` + `react-i18next` | vu en cours (ex5–6) | FR / EN |
| `axios` | vu en cours (ex2) | Appels aux API |
| **`@capacitor/local-notifications`** | nouveau | Vraies notifications natives (ouvertures, alertes, récap) |
| **`recharts`** | nouveau | Graphiques interactifs (courbes, anneaux) — composants React déclaratifs |
| **React Context + `useReducer`** | nouveau (suite logique) | État global : évite de passer les props à travers 5 niveaux d'écrans, comme on le faisait depuis `App` en ex4 |
| **Vitest** (déjà dans le template) | outil | Tests unitaires des calculs financiers et des horaires de marché |

---

## 5. Architecture

```
src/
├── App.tsx                  # Routes + onglets (comme ex4_5)
├── i18n/                    # i18next + fr.json / en.json (comme ex5–6)
├── theme/                   # Couleurs, thème clair/sombre
├── models/                  # Types TypeScript (Stock, Transaction, Alert…)
├── data/                    # Données de référence (marchés, jours fériés, démo)
├── services/                # Logique métier, sans interface
│   ├── market/              # Fournisseurs de cours : DemoProvider | FinnhubProvider
│   ├── portfolio.ts         # Calculs : PRU, gains, répartition, historique
│   ├── marketHours.ts       # Ouvertures, fuseaux, jours fériés
│   ├── notifications.ts     # Programmation des notifications natives
│   ├── alerts.ts            # Évaluation des alertes
│   ├── news.ts              # Fil d'actualités personnalisé
│   ├── fx.ts                # Taux de change
│   ├── auth.ts              # Comptes, hachage des mots de passe
│   └── storage.ts           # Accès à Capacitor Preferences
├── context/                 # AppContext : utilisateur, portefeuille, réglages
├── components/              # Composants réutilisables (cartes, graphiques…)
└── pages/                   # Un fichier par écran
```

**Principe :** les pages affichent, les services calculent, le contexte garde l'état.
Le fournisseur de cours est interchangeable : en mode **démo** (par défaut) ou **réel** (clé Finnhub), sans changer les écrans.

### Données : réelles ou fictives ?
- **Cours boursiers** : mode démo par défaut, avec des cours **fictifs** générés et clairement signalés (badge « DÉMO » permanent). Mode réel via **Finnhub** (clé gratuite) pour les actions américaines.
- **Taux de change** : réels, via **Frankfurter** (taux officiels de la Banque centrale européenne, sans clé). Repli sur des taux fixes signalés si pas de réseau.
- **Horaires et jours fériés** : calculés par des règles (ex. Pâques, « 3e lundi de janvier »), sources officielles indiquées dans le code. Fermetures exceptionnelles dans une liste modifiable.
- **Actualités** : en démo, exemples **fictifs** étiquetés ; en mode réel, actualités Finnhub.

### Notifications : comment ça marche vraiment sur le téléphone
1. **Ouvertures de marchés et récapitulatif** : l'application calcule les prochaines ouvertures (14 jours) et les **programme dans Android** via Local Notifications. Elles arrivent même si l'application est fermée.
2. **Alertes de prix** : vérifiées à chaque rafraîchissement des cours (toutes les 60 s quand l'app est ouverte, et au retour dans l'app). Une alerte déclenchée envoie une vraie notification native.
3. **Évolution prévue (V2)** : un petit serveur vérifie les prix en continu et envoie des **notifications push** (Firebase Cloud Messaging), pour être alerté même app fermée.

```
[Téléphone]  Vigie ──(HTTPS)──> [Serveur proxy V2] ──> Finnhub / autres API
                │                        │
                └── notifications locales └── push FCM (V2)
```

---

## 6. Structure des écrans

**Barre de navigation inférieure (5 onglets) :**

| Onglet | Écran | Sous-écrans |
|---|---|---|
| 🏠 Accueil | Tableau de bord | Personnaliser le dashboard |
| 💼 Portefeuille | Positions · Historique · Statistiques | Détail position, Ajouter/modifier une opération |
| 📈 Marchés | Recherche, favoris, classements, secteurs | Fiche action, Comparateur |
| 📰 Actus | Fil personnalisé + Calendrier | Détail actualité |
| ⚙️ Réglages | Profil, notifications, annonces, préférences | Alertes, Marchés suivis, Simulateur, Apprendre |

Écrans hors onglets : Connexion, Inscription.

---

## 7. API

| API | Utilisation | Clé | Remarque |
|---|---|---|---|
| **Finnhub** (`finnhub.io`) | Cours, recherche, profil entreprise, actualités, calendrier des résultats | Gratuite (60 appels/min) | Plan gratuit : actions US principalement, pas d'historique |
| **Frankfurter** (`frankfurter.dev`) | Taux de change CHF/EUR/USD | Aucune | Données BCE |
| **Serveur proxy (V2)** | Cacher la clé API, alertes en continu, push | — | Recommandé avant une vraie mise en production |

---

## 8. Sécurité et fiabilité
- Mots de passe **jamais stockés en clair** : PBKDF2 (100 000 itérations) + sel aléatoire, via WebCrypto.
- Données stockées **uniquement sur le téléphone**, séparées par utilisateur ; aucune donnée de portefeuille n'est envoyée aux API (seulement les symboles boursiers).
- **Validation** de chaque formulaire (quantité > 0, prix > 0, impossible de vendre plus que ce qu'on possède, dates valides).
- **Gestion des erreurs** : réseau indisponible → données en cache + message clair ; API en erreur → repli sans planter.
- **Mode discret** pour masquer les montants.
- HTTPS uniquement pour les API ; clé API dans un fichier `.env` non versionné (à déplacer côté serveur en V2).
- **Calculs testés** automatiquement (Vitest).
- Avertissement permanent : *« Informations à titre indicatif, ne constituent pas un conseil financier. »*
