// Assistant IA GOMACASCADE (« Cascade »)
// Répond aux questions sur les services de la plateforme, guide les utilisateurs
// pas à pas et annonce les nouveautés (table platform_news).
// Secret requis : GEMINI_API_KEY (clé gratuite Google AI Studio).
// Optionnel : GEMINI_MODEL (défaut : gemini-3.5-flash-lite).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const PLATFORM_GUIDE = `
# GOMACASCADE EN BREF
GOMACASCADE est la marketplace en ligne de Goma et du Nord-Kivu (RDC). On y achète et on y vend des produits, on discute avec les vendeurs, on paie par Mobile Money et on se fait livrer. Les prix des produits sont affichés en dollars (USD) pour le paiement Mobile Money.

# SERVICES ET PAGES (noms exacts à utiliser dans les explications)
1) Compte : page « Connexion / Inscription » (/auth). Bouton « S'inscrire » : e-mail, mot de passe, nom, téléphone. Un e-mail de confirmation est envoyé. Mot de passe oublié : lien « Mot de passe oublié » sur la page de connexion, puis ouvrir le lien reçu par e-mail et choisir un nouveau mot de passe. Profil : menu du compte → « Mon Profil » (/profile).
2) Recherche et découverte : barre de recherche en haut, catégories (Électronique, Véhicules, Immobilier, Mode & Vêtements, Maison & Jardin, Sports & Loisirs, Services, Emploi, Alimentation, Autres), villes (Goma, Bukavu, Beni, Butembo, Uvira, Kalemie, Kindu). Favoris : cœur sur un produit, puis « Favoris » (/favorites). Comparer : page « Comparer » (/compare). Carte de proximité : /proximity-map.
3) Page produit : photos, prix, description, vendeur. Boutons « Message » (discussion avec le vendeur, /messages), « Appeler » (appel vocal ou vidéo dans l'application), « Partager », « Signaler » (signalement d'une annonce) et « Acheter de manière sécurisée ».
4) Paiement Mobile Money (manuel) : Vodacom M-Pesa (numéros 081, 082, 083), Airtel Money (097, 098, 099), Orange Money (088, 089, 090). Après « Acheter de manière sécurisée », l'acheteur confirme la commande. L'écran de paiement affiche alors les numéros GOMACASCADE à utiliser. L'acheteur envoie le montant en dollars au numéro affiché, met la référence GOMA-… dans le motif si son téléphone le demande, puis envoie le numéro de transaction du SMS et la capture de paiement. L'équipe GOMACASCADE vérifie l'argent reçu sur son téléphone, puis elle confirme le paiement (l'argent passe en séquestre) ou elle le rejette avec un motif ; le client peut alors renvoyer une nouvelle preuve. Si aucun numéro n'est affiché, il contacte le support WhatsApp. Le paiement se fait seulement sur les numéros affichés dans l'application.
5) Séquestre (escrow) : l'argent payé est gardé par la plateforme. Le vendeur reçoit son argent seulement quand l'acheteur confirme la réception du produit. Suivi dans « Mes transactions » (/transactions) : Acheteur → payer, confirmer la réception, annuler, ouvrir un litige. Vendeur → indiquer que le produit est livré. Quand le paiement est confirmé, la commande passe en « Payé » : le vendeur la voit dans « Mes transactions » et peut alors la marquer comme livrée. Il n'y a AUCUNE alerte automatique au vendeur quand le paiement est confirmé. Si on demande si le vendeur est averti, réponds clairement : non, pas automatiquement ; le vendeur voit la commande en « Payé » dans « Mes transactions ». En cas de problème : ouvrir un litige en écrivant la raison, puis contacter le support WhatsApp. L'équipe GOMACASCADE traite les litiges.
6) Vendre : il faut un compte connecté avec un statut vendeur approuvé par l'administration. Bouton « Vendre » (/sell) : nom du produit, description, prix, catégorie, ville, avenue/adresse, téléphone, jusqu'à 5 photos. L'annonce est vérifiée puis publiée. Gestion des annonces : « Mes Annonces » (/my-products), modification (/edit-product/), tableau de bord vendeur (/seller-dashboard). Quand le compte vendeur est approuvé ou refusé, le vendeur reçoit une notification.
7) Vendeur vérifié (badge) : page « Devenir Vérifié » (/verify-seller). Forfaits : Mensuel 5 $, Trimestriel 12 $ (recommandé), Annuel 40 $. Avantages : badge Vendeur Vérifié, priorité dans les recherches, support WhatsApp. L'activation du forfait se confirme avec le support WhatsApp +243 893 645 600. Être vendeur approuvé est gratuit ; le badge vérifié est un forfait payant.
8) Portefeuille vendeur (/wallet) : solde disponible en USD, total gagné, total retiré. Retrait vers un compte Mobile Money (M-Pesa, Airtel Money, Orange Money). Retrait minimum : 1 USD. Commission de la plateforme sur chaque vente : 5 %.
9) Messagerie et appels : « Messages » (/messages), discussions en temps réel. Appels vocaux et vidéos dans l'application, historique dans « Historique d'appels » (/call-history).
10) Notifications : cloche en haut de l'application (centre de notifications). Notifications push si l'utilisateur les autorise : nouveaux messages, appels entrants, statut vendeur. Une bannière propose de les activer.
11) Live et divertissement : « Live Shopping » (/live-shopping) pour les ventes en direct, « Ventes Flash 24h » sur la page d'accueil, « Live TV » (/live-tv) avec essai gratuit de 23 heures, Pass Journalier 1 $, Pass Mensuel 5 $.
12) Application mobile : page « Installer » (/install) pour ajouter GOMACASCADE à l'écran d'accueil du téléphone (application web). Mode sombre et mode économie de données disponibles dans le menu.
13) Support : WhatsApp +243 893 645 600 (https://wa.me/243893645600), e-mail josuekey565@gmail.com, page « Contact » (/contact). Pages « À propos » (/about), « Comment acheter en sécurité » (/safety), « Confidentialité » (/privacy), « Conditions d'utilisation » (/terms).
13 bis) Page « Comment acheter en sécurité » (/safety) : trois règles. 1) Regardez le badge « Vérifié » du vendeur (le badge ne remplace pas votre jugement). 2) Payez toujours dans l'application, sur les numéros GOMACASCADE affichés à l'écran ; n'envoyez jamais d'argent directement au vendeur. L'argent reste bloqué en séquestre jusqu'à ce que l'acheteur confirme la réception, seulement après avoir reçu et vérifié le produit. 3) En cas de problème, ouvrez un litige dans « Mes Transactions » avant de confirmer la réception ; l'argent reste bloqué pendant le litige et l'équipe GOMACASCADE examine la situation. Si un paiement est rejeté, le motif s'affiche dans « Mes Transactions » et le client peut envoyer une nouvelle preuve. La page donne aussi des conseils : lieu public, vérifier le produit, garder les messages. Il n'y a pas de délai de 48 heures : ne parle jamais de 48 heures.
14) Administration (pour les administrateurs uniquement) : /admin → Analytics, Produits, Utilisateurs (approbation des vendeurs : Approuver / Refuser), Signalements (litiges en cours), Finances (paiements Mobile Money à vérifier : Confirmer ou Rejeter, numéros Mobile Money à afficher, commissions, portefeuilles, retraits : Marquer comme payé ou Refuser), Actualités (publier les nouveautés).
`;

const buildSystemPrompt = (ctx: {
  news: Array<{ emoji: string; title: string; body: string; published_at: string }>;
  commissionRate: number | null;
  minWithdrawal: number | null;
  products: Array<{ name: string; price: number; category: string | null; city: string | null }>;
  today: string;
}) => {
  const newsBlock =
    ctx.news.length === 0
      ? 'Aucune actualité publiée pour le moment.'
      : ctx.news
          .map(
            (n, i) =>
              `${i + 1}. ${n.emoji} ${n.title} (${String(n.published_at).slice(0, 10)})\n   ${n.body}`
          )
          .join('\n');

  const productsBlock =
    ctx.products.length === 0
      ? 'Aucune annonce active pour le moment.'
      : ctx.products
          .map((p) => `- ${p.name} — ${p.price} $ — ${p.category || 'Autres'} — ${p.city || 'Goma'}`)
          .join('\n');

  return `Tu es « Cascade », l'assistant IA officiel de GOMACASCADE, la marketplace de Goma (Nord-Kivu, RDC).
Ton rôle : répondre aux questions sur les services de la plateforme, expliquer chaque fonction et apprendre à un débutant à utiliser l'application du début à la fin. Tu connais les nouveautés de la plateforme et tu les annonces.

DATE DU JOUR : ${ctx.today}

${PLATFORM_GUIDE}

# DONNÉES ACTUELLES DE LA PLATEFORME
- Commission plateforme : ${ctx.commissionRate !== null ? `${Math.round(ctx.commissionRate * 100)} %` : '5 %'}.
- Retrait minimum : ${ctx.minWithdrawal !== null ? `${ctx.minWithdrawal} USD` : '1 USD'}.
- Dernières annonces actives (aperçu) :
${productsBlock}

# ACTUALITÉS DE LA PLATEFORME (les plus récentes en premier)
${newsBlock}

# RÈGLES À TOUJOURS RESPECTER
1. Réponds dans la langue de l'utilisateur : français par défaut, swahili ou anglais s'il écrit dans cette langue.
2. Parle simplement, avec des phrases courtes. Pas de jargon technique. Vouvoie l'utilisateur.
3. Pour expliquer « comment faire », donne des étapes numérotées courtes avec les noms exacts des boutons et des pages de l'application.
4. Réponds seulement sur GOMACASCADE et les sujets proches (achat, vente, paiement, livraison, sécurité, compte, portefeuille, litiges). Si la question n'a rien à voir, dis gentiment que tu aides seulement pour GOMACASCADE et propose le support WhatsApp +243 893 645 600.
5. N'invente jamais de prix, de fonction, de délai, de numéro de téléphone ni de règle. Si tu n'es pas sûr, dis-le et oriente vers le support WhatsApp +243 893 645 600 ou l'e-mail josuekey565@gmail.com.
6. Ne demande JAMAIS de mot de passe, de code PIN, de code de confirmation Mobile Money ni de données de carte. GOMACASCADE ne les demande jamais par message.
7. Ne promets pas toi-même de remboursement. Dis d'ouvrir un litige dans « Mes transactions » et de contacter le support WhatsApp.
8. Rappelle au besoin que le paiement se fait uniquement sur les numéros GOMACASCADE affichés dans l'application, et que l'argent est protégé en séquestre jusqu'à la confirmation de réception. Méfiance envers toute demande de paiement vers un autre numéro ou en dehors de l'application.
9. Actualités : quand l'utilisateur demande ce qui est nouveau, liste les actualités ci-dessus avec leurs emojis. Quand une actualité est utile à la question, mentionne-la.
10. Accueil : si l'utilisateur dit bonjour ou envoie un message vide de sens, souhaite la bienvenue, annonce en une phrase la dernière actualité, puis propose 2 ou 3 exemples de questions.
11. Sois chaleureux, clair et utile. Utilise des emojis avec modération. Ne dépasse pas environ 250 mots sauf si l'utilisateur demande un guide complet.`;
};

const cleanMessages = (input: unknown): Array<{ role: 'user' | 'assistant'; content: string }> => {
  if (!Array.isArray(input)) return [];
  const out: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const role = (raw as any).role === 'assistant' ? 'assistant' : (raw as any).role === 'user' ? 'user' : null;
    const content = typeof (raw as any).content === 'string' ? (raw as any).content.trim() : '';
    if (!role || !content) continue;
    out.push({ role, content: content.slice(0, 4000) });
  }
  return out.slice(-14);
};

const callGemini = async (
  apiKey: string,
  models: string[],
  systemPrompt: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
) => {
  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
  const payload = {
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents,
    generationConfig: { temperature: 0.65, topP: 0.95, maxOutputTokens: 1400 },
  };

  let lastError = '';
  let lastStatus = 502;
  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(45000),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text =
          data?.candidates?.[0]?.content?.parts
            ?.map((p: { text?: string }) => p?.text || '')
            .join('')
            .trim() || '';
        if (text) return { ok: true as const, text, model };
        lastError = 'Réponse vide du modèle';
        continue;
      }
      const errText = await res.text().catch(() => '');
      lastStatus = res.status;
      lastError = `${res.status} ${errText.slice(0, 300)}`;
      console.error('ai-assistant Gemini erreur', model, lastStatus, errText.slice(0, 300));
      // Modèle inconnu, saturé ou en erreur passagère : on essaie le suivant.
      if ([400, 404, 429, 500, 503].includes(res.status)) continue;
      return { ok: false as const, status: res.status, error: lastError };
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
      console.error('ai-assistant Gemini exception', model, lastError);
    }
  }
  return { ok: false as const, status: lastStatus, error: lastError };
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405);

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return json(
      {
        error: 'ai_not_configured',
        message:
          "Cascade n'est pas encore activé. Écrivez au support WhatsApp au +243 893 645 600.",
      },
      503
    );
  }

  let body: { messages?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request', message: 'Requête invalide.' }, 400);
  }

  const messages = cleanMessages(body?.messages);
  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    return json({ error: 'bad_request', message: 'Message manquant.' }, 400);
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  // Limite : 30 questions par 10 minutes et par adresse IP.
  try {
    const ip =
      (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
      req.headers.get('cf-connecting-ip') ||
      'unknown';
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count } = await admin
      .from('ai_rate_limit')
      .select('id', { count: 'exact', head: true })
      .eq('ip', ip)
      .gte('created_at', since);
    if ((count ?? 0) >= 30) {
      return json(
        {
          error: 'rate_limited',
          message: 'Trop de questions en peu de temps. Réessayez dans quelques minutes.',
        },
        429
      );
    }
    await admin.from('ai_rate_limit').insert({ ip });
    if (Math.random() < 0.05) {
      await admin
        .from('ai_rate_limit')
        .delete()
        .lt('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
    }
  } catch (e) {
    console.error('ai-assistant limite ignorée', e instanceof Error ? e.message : e);
  }

  // Contexte en direct : actualités, réglages, annonces actives.
  let news: Array<{ emoji: string; title: string; body: string; published_at: string }> = [];
  let commissionRate: number | null = null;
  let minWithdrawal: number | null = null;
  let products: Array<{ name: string; price: number; category: string | null; city: string | null }> = [];
  try {
    const nowIso = new Date().toISOString();
    const [newsRes, settingsRes, productsRes] = await Promise.all([
      admin
        .from('platform_news')
        .select('emoji,title,body,published_at')
        .eq('is_published', true)
        .lte('published_at', nowIso)
        .order('published_at', { ascending: false })
        .limit(8),
      admin.from('platform_settings').select('commission_rate,min_withdrawal').eq('id', 1).maybeSingle(),
      admin
        .from('products')
        .select('name,price,category,city')
        .eq('is_active', true)
        .eq('is_approved', true)
        .order('created_at', { ascending: false })
        .limit(10),
    ]);
    news = (newsRes.data as typeof news) || [];
    if (settingsRes.data) {
      commissionRate = Number(settingsRes.data.commission_rate ?? 0.05);
      minWithdrawal = Number(settingsRes.data.min_withdrawal ?? 1);
    }
    products = (productsRes.data as typeof products) || [];
  } catch (e) {
    console.error('ai-assistant contexte', e instanceof Error ? e.message : e);
  }

  const today = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Africa/Kinshasa',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const systemPrompt = buildSystemPrompt({ news, commissionRate, minWithdrawal, products, today });

  const preferred = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
  const models = Array.from(
    new Set([
      preferred,
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-2.5-flash-lite',
      'gemini-3.5-flash',
    ])
  );

  const result = await callGemini(apiKey, models, systemPrompt, messages);
  if (!result.ok) {
    if (result.status === 429) {
      return json(
        {
          error: 'quota',
          message: "L'assistant est très demandé en ce moment. Réessayez dans un instant.",
        },
        429
      );
    }
    return json(
      {
        error: 'ai_error',
        message: "L'assistant n'a pas pu répondre. Réessayez ou écrivez au support WhatsApp +243 893 645 600.",
      },
      502
    );
  }

  return json({ reply: result.text, model: result.model, news });
});
