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

// Devine le réseau Mobile Money à partir du numéro (RDC, indicatif 243)
const detectCorrespondent = (phone: string): string => {
  const digits = phone.replace(/\D/g, '');
  const local = digits.startsWith('243') ? digits.slice(3) : digits;
  if (/^(81|82|83)/.test(local)) return 'VODACOM_MPESA_COD';
  if (/^(97|98|99)/.test(local)) return 'AIRTEL_OAPI_COD';
  if (/^(88|89|90)/.test(local)) return 'ORANGE_COD';
  return Deno.env.get('PAWAPAY_CORRESPONDENT') || 'VODACOM_MPESA_COD';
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
      const data = await res.json();
      if (!res.ok) return json({ error: data.message || 'Erreur PawaPay' }, res.status);
      return json({ status: data.status || 'UNKNOWN', depositId: body.depositId });
    }

    // 4. Initier un paiement
    const amount = Number(body.amount);
    const phoneNumber = String(body.phoneNumber || '');
    const description = String(body.description || 'Paiement GOMACASCADE').slice(0, 22);

    if (!Number.isFinite(amount) || amount <= 0) {
      return json({ error: 'Montant invalide' }, 400);
    }
    if (phoneNumber.replace(/\D/g, '').length < 9) {
      return json({ error: 'Numéro de téléphone invalide' }, 400);
    }

    const depositId = crypto.randomUUID();
    const payload = {
      depositId,
      amount: String(amount),
      currency: Deno.env.get('PAWAPAY_CURRENCY') || 'USD',
      correspondent: detectCorrespondent(phoneNumber),
      payer: {
        type: 'MSISDN',
        address: { value: phoneNumber.replace(/\s/g, '') },
      },
      statementDescription: description,
    };

    const res = await fetch(`${PAWAPAY_API_URL}/deposits`, {
      method: 'POST',
      headers: pawapayHeaders,
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      return json({ error: data.message || 'Erreur PawaPay' }, res.status);
    }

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
