# GOMACASCADE

Marketplace entre vendeurs et acheteurs à Goma (RDC), avec messagerie, appels, carte des produits, paiements Mobile Money et système de séquestre (escrow).

Stack : Vite, React, TypeScript, Tailwind CSS, shadcn-ui, Supabase (base de données, authentification, fonctions serveur), Capacitor (Android / iOS).

## 1. Prérequis

- Node.js 18 ou plus, avec npm
- Un compte Supabase avec un projet (base de données déjà configurée par les migrations dans `supabase/migrations`)
- Facultatif : un compte TMDB (films), Mapbox (carte), PawaPay (paiements)

## 2. Installation

```sh
git clone <URL_DE_VOTRE_DEPOT>
cd goma-connect
npm ci
```

## 3. Variables d'environnement

Copiez le modèle puis remplissez vos valeurs :

```sh
cp .env.example .env
```

Variables du fichier `.env` (visibles par le navigateur, donc seulement des clés publiques) :

| Variable | Rôle |
| --- | --- |
| `VITE_SUPABASE_URL` | URL du projet Supabase |
| `VITE_SUPABASE_PROJECT_ID` | Identifiant du projet Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clé publique (publishable / anon) Supabase |
| `VITE_TMDB_API_KEY` | Clé API TMDB (films et séries) |
| `VITE_MAPBOX_TOKEN` | Jeton public Mapbox (`pk....`) |
| `VITE_IPTV_URL`, `VITE_IPTV_USERNAME`, `VITE_IPTV_PASSWORD` | Serveur IPTV (facultatif) |

**Important :** le fichier `.env` est ignoré par Git (voir `.gitignore`). Ne le partagez jamais et ne le commitez jamais. Si un secret a déjà été envoyé sur GitHub, changez-le chez le fournisseur (le supprimer du code ne suffit pas).

Secrets serveur (jamais dans le code du navigateur) :

- `PAWAPAY_TOKEN` : jeton PawaPay, à mettre dans les secrets Supabase (voir plus bas).

## 4. Lancer le projet

```sh
npm run dev
```

Ouvrez l'adresse affichée (par défaut http://localhost:8080).

Autres commandes :

```sh
npm run build       # build de production dans dist/
npm run preview     # prévisualiser le build
npm run lint        # ESLint
npm run typecheck   # vérification TypeScript
```

## 5. Base de données et fonction PawaPay (Supabase)

Les tables sont créées par les fichiers SQL de `supabase/migrations`. Appliquez-les dans votre projet Supabase (SQL Editor ou `npx supabase db push`).

Les paiements passent par la fonction serveur `supabase/functions/pawapay`. Le jeton PawaPay reste sur le serveur.

1. Connectez la CLI Supabase (une seule fois) :

```sh
npx supabase login
npx supabase link --project-ref VOTRE_PROJECT_REF
```

2. Ajoutez le secret PawaPay (ou faites-le dans le tableau de bord Supabase : Edge Functions → Secrets) :

```sh
npx supabase secrets set PAWAPAY_TOKEN=votre_nouveau_jeton
# Facultatif : PAWAPAY_CURRENCY=USD  PAWAPAY_CORRESPONDENT=VODACOM_MPESA_COD
```

3. Déployez la fonction :

```sh
npx supabase functions deploy pawapay
```

Puis créez une nouvelle clé API PawaPay dans votre tableau de bord PawaPay et révoquez l'ancienne clé qui était dans le code.

## 6. Application mobile (Capacitor)

```sh
npm run build
npx cap sync
npx cap open android   # ou ios
```

`capacitor.config.ts` utilise le dossier `dist` (build local). L'ancienne URL Lovable a été retirée.

## 7. Sécurité — à faire par le propriétaire du projet

- Révoquez l'ancien jeton PawaPay et créez-en un nouveau (il a été exposé dans le code).
- Créez une nouvelle clé TMDB et supprimez l'ancienne.
- Changez les mots de passe des comptes IPTV qui étaient dans le code.
- Le fichier `.env` a été retiré du suivi Git. Faites un commit et poussez pour que GitHub ne le suive plus. Pour effacer aussi l'historique, demandez de l'aide (réécriture d'historique) — ce n'est pas fait automatiquement.
- Ne mettez jamais de secret dans le code du navigateur : utilisez `.env` pour les clés publiques, et les secrets Supabase pour tout le reste.
