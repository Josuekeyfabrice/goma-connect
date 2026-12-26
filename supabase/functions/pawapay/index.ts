// Fonction serveur Supabase pour PawaPay (GOMACASCADE)
// Le jeton PawaPay reste ici, sur le serveur, dans le secret PAWAPAY_TOKEN.
// Déploiement: npx supabase functions deploy pawapay
// Secret:      npx supabase secrets set PAWAPAY_TOKEN=...
// Optionnel:   PAWAPAY_CURRENCY (défaut: USD), PAWAPAY_CORRESPONDENT (défaut: VODACOM_MPESA_COD)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const PAWAPAY_API_URL = 'https://api.pawapay.io/v1';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

// Formate le numéro pour PawaPay : 243 suivi de 9 chiffres (RDC).
// Accepte +243 81..., 24381..., 081..., 81...
const normalizePhone = (phone: string): string | null => {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('243')) {
    return digits.length === 12 ? digits : null;
  }
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 9) return `243${digits}`;
  return null;
};

// Réseaux Mobile Money disponibles en RDC sur PawaPay
const ALLOWED_CORRESPONDENTS = new Set([
  'VODACOM_MPESA_COD', // Vodacom M-Pesa
  'AIRTEL_COD',        // Airtel Money
  'ORANGE_COD',        // Orange Money
]);

// Devine le réseau Mobile Money à partir du numéro (RDC, indicatif 243)
const detectCorrespondent = (msisdn: string): string => {
  const local = msisdn.startsWith('243') ? msisdn.slice(3) : msisdn;
  if (/^(81|82|83)/.test(local)) return 'VODACOM_MPESA_COD';
  if (/^(97|98|99)/.test(local)) return 'AIRTEL_COD';
  if (/^(88|89|90)/.test(local)) return 'ORANGE_COD';
  return Deno.env.get('PAWAPAY_CORRESPONDENT') || 'VODACOM_MPESA_COD';
};

// Met la transaction à jour quand PawaPay donne un statut final.
// Le rappel (pawapay-callback) fait la même chose, ceci sert de secours.
const finalizeTransaction = async (depositId: string, status: string) => {
  if (status !== 'COMPLETED' && status !== 'FAILED' && status !== 'REJECTED') return;
  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );
  if (status === 'COMPLETED') {
    await admin
      .from('transactions')
      .update({ status: 'paid', escrow_status: 'held' })
      .eq('deposit_id', depositId)
      .eq('status', 'pending');
  } else {
    await admin
      .from('transactions')
      .update({ status: 'cancelled', escrow_status: 'refunded' })
      .eq('deposit_id', depositId)
      .eq('status', 'pending');
  }
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // 1. Vérifier que l'appelant est un utilisateur connecté
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Non autorisé' }, 401);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: 'Non autorisé' }, 401);

    // 2. Lire le secret PawaPay (jamais exposé au navigateur)
    const token = Deno.env.get('PAWAPAY_TOKEN');
    if (!token) {
      return json({ error: 'PawaPay non configuré sur le serveur' }, 500);
    }

    const pawapayHeaders = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'initiate';

    // 3. Vérifier le statut d'un paiement
    if (action === 'status') {
      if (!body.depositId || typeof body.depositId !== 'string') {
        return json({ error: 'depositId manquant' }, 400);
      }
      const res = await fetch(`${PAWAPAY_API_URL}/deposits/${encodeURIComponent(body.depositId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        console.error('PawaPay statut échoué:', res.status, JSON.stringify(data));
        const message = data && !Array.isArray(data) ? data.message : null;
        return json({ error: message || 'Erreur PawaPay' }, res.status);
      }
      // PawaPay renvoie une liste avec au plus un dépôt.
      const deposit = Array.isArray(data) ? data[0] : data;
      const status = deposit?.status || 'UNKNOWN';
      await finalizeTransaction(body.depositId, status);
      return json({ status, depositId: body.depositId });
    }

    // 4. Initier un paiement
    const amount = Number(body.amount);
    const phoneNumber = String(body.phoneNumber || '');
    const description = String(body.description || 'Paiement GOMACASCADE').slice(0, 22);

    if (!Number.isFinite(amount) || amount <= 0) {
      return json({ error: 'Montant invalide' }, 400);
    }
    const msisdn = normalizePhone(phoneNumber);
    if (!msisdn) {
      return json({ error: 'Numéro de téléphone invalide' }, 400);
    }

    // Le client choisit son réseau dans l'application.
    // Sinon on le devine partir du numéro de téléphone.
    const requested = typeof body.correspondent === 'string' ? body.correspondent : '';
    const correspondent = ALLOWED_CORRESPONDENTS.has(requested)
      ? requested
      : detectCorrespondent(msisdn);

    const currency = Deno.env.get('PAWAPAY_CURRENCY') || 'USD';
    // Numéro masqué dans les logs (jamais le numéro complet).
    const maskedPhone = `${msisdn.slice(0, 5)}****${msisdn.slice(-2)}`;
    console.log('PawaPay demande de paiement:', { correspondent, currency, amount, phone: maskedPhone });

    const depositId = crypto.randomUUID();
    const payload = {
      depositId,
      amount: amount.toFixed(2),
      currency,
      correspondent,
      payer: {
        type: 'MSISDN',
        address: { value: msisdn },
      },
      statementDescription: description,
    };

    const res = await fetch(`${PAWAPAY_API_URL}/deposits`, {
      method: 'POST',
      headers: pawapayHeaders,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error('PawaPay a refusé la demande:', res.status, JSON.stringify(data));
      return json({ error: data.message || 'Erreur PawaPay' }, res.status);
    }

    console.log('PawaPay a accepté la demande:', data.status || 'ACCEPTED', data.depositId || depositId);

    const finalDepositId = data.depositId || depositId;

    // Lier la transaction à ce paiement pour que le rappel PawaPay la retrouve
    if (typeof body.transactionId === 'string' && body.transactionId) {
      const admin = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );
      await admin
        .from('transactions')
        .update({ deposit_id: finalDepositId })
        .eq('id', body.transactionId)
        .eq('buyer_id', user.id);
    }

    return json({
      status: data.status || 'ACCEPTED',
      depositId: finalDepositId,
      redirectUrl: data.redirectUrl,
    });
  } catch (error) {
    console.error('PawaPay function error:', error);
    return json({ error: 'Erreur serveur PawaPay' }, 500);
  }
});
