// Fonction serveur Supabase pour les retraits vendeurs via PawaPay (GOMACASCADE)
// Le jeton PawaPay reste ici, sur le serveur, dans le secret PAWAPAY_TOKEN.
// Déploiement: npx supabase functions deploy pawapay-payout
// Actions:
//   - withdraw (défaut) : réserve le montant et demande le virement Mobile Money
//   - status : vérifie un retrait existant de l'utilisateur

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

const ALLOWED_CORRESPONDENTS = new Set([
  'VODACOM_MPESA_COD',
  'AIRTEL_COD',
  'ORANGE_COD',
]);

const detectCorrespondent = (msisdn: string): string => {
  const local = msisdn.startsWith('243') ? msisdn.slice(3) : msisdn;
  if (/^(81|82|83)/.test(local)) return 'VODACOM_MPESA_COD';
  if (/^(97|98|99)/.test(local)) return 'AIRTEL_COD';
  if (/^(88|89|90)/.test(local)) return 'ORANGE_COD';
  return Deno.env.get('PAWAPAY_CORRESPONDENT') || 'VODACOM_MPESA_COD';
};

const serviceClient = () =>
  createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

// Met le retrait à jour quand PawaPay donne un statut final.
// Le rappel (pawapay-callback) fait la même chose, ceci sert de secours.
const finalizePayout = async (payoutId: string, status: string, reason?: string | null) => {
  const db = serviceClient();
  if (status === 'COMPLETED') {
    await db.rpc('complete_withdrawal', { p_payout_id: payoutId });
  } else if (status === 'FAILED' || status === 'REJECTED') {
    await db.rpc('fail_withdrawal', {
      p_payout_id: payoutId,
      p_reason: reason || 'Paiement refusé par PawaPay',
    });
  }
};

const getPayoutStatus = async (
  payoutId: string,
  token: string
): Promise<{ status: string; failureReason: string | null }> => {
  try {
    const res = await fetch(`${PAWAPAY_API_URL}/payouts/${encodeURIComponent(payoutId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return { status: 'UNKNOWN', failureReason: null };
    const item = Array.isArray(data) ? data[0] : (data?.data ?? data);
    return {
      status: item?.status || 'UNKNOWN',
      failureReason: item?.failureReason?.failureMessage || item?.failureReason || null,
    };
  } catch {
    return { status: 'UNKNOWN', failureReason: null };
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
      return json({ error: 'Retrait indisponible : PawaPay n\'est pas configuré sur le serveur' }, 503);
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'withdraw';

    // 3. Vérifier le statut d'un retrait de l'utilisateur
    if (action === 'status') {
      const payoutId = typeof body.payoutId === 'string' ? body.payoutId : '';
      if (!payoutId) return json({ error: 'payoutId manquant' }, 400);

      const { data: withdrawal } = await supabase
        .from('withdrawals')
        .select('payout_id, status')
        .eq('payout_id', payoutId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (!withdrawal) return json({ error: 'Retrait introuvable' }, 404);

      const check = await getPayoutStatus(payoutId, token);
      if (check.status === 'COMPLETED' || check.status === 'FAILED' || check.status === 'REJECTED') {
        await finalizePayout(payoutId, check.status, check.failureReason);
      }
      return json({ payoutId, status: check.status });
    }

    // 4. Demander un retrait
    const amount = Math.round(Number(body.amount) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0) {
      return json({ error: 'Montant invalide' }, 400);
    }

    const msisdn = normalizePhone(String(body.phoneNumber || ''));
    if (!msisdn) {
      return json({ error: 'Numéro de téléphone invalide' }, 400);
    }

    const requested = typeof body.correspondent === 'string' ? body.correspondent : '';
    const correspondent = ALLOWED_CORRESPONDENTS.has(requested)
      ? requested
      : detectCorrespondent(msisdn);

    // 5. Réserver le montant sur le portefeuille du vendeur
    //    (solde vérifié et débité côté base, de façon atomique).
    const { data: reserved, error: reserveError } = await supabase.rpc('reserve_withdrawal', {
      p_amount: amount,
      p_phone: msisdn,
      p_correspondent: correspondent,
    });
    if (reserveError || !reserved?.payoutId) {
      const message = reserveError?.message || 'Retrait impossible';
      return json({ error: message }, 400);
    }

    const payoutId = String(reserved.payoutId);
    const currency = Deno.env.get('PAWAPAY_CURRENCY') || 'USD';
    const country = Deno.env.get('PAWAPAY_COUNTRY') || 'COD';
    const maskedPhone = `${msisdn.slice(0, 5)}****${msisdn.slice(-2)}`;
    console.log('PawaPay demande de retrait:', { correspondent, currency, amount, phone: maskedPhone });

    const payload = {
      payoutId,
      amount: amount.toFixed(2),
      currency,
      country,
      correspondent,
      recipient: {
        type: 'MSISDN',
        address: { value: msisdn },
      },
      customerTimestamp: new Date().toISOString(),
      statementDescription: 'Retrait GOMACASCADE',
    };

    let res: Response;
    let data: any = {};
    try {
      res = await fetch(`${PAWAPAY_API_URL}/payouts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      data = await res.json().catch(() => ({}));
    } catch (networkError) {
      // Réseau coupé : on ne rembourse pas tout de suite, PawaPay a peut-être reçu la demande.
      console.error('PawaPay retrait: erreur réseau', networkError);
      const check = await getPayoutStatus(payoutId, token);
      if (check.status === 'COMPLETED') {
        await finalizePayout(payoutId, 'COMPLETED');
        return json({ status: 'COMPLETED', payoutId, amount });
      }
      if (check.status === 'FAILED' || check.status === 'REJECTED') {
        await finalizePayout(payoutId, check.status, check.failureReason);
        return json({ error: 'Le retrait a échoué. Le montant est revenu sur votre solde.' }, 502);
      }
      return json({
        status: 'PENDING',
        payoutId,
        amount,
        message: 'Retrait en cours de vérification.',
      }, 202);
    }

    const db = serviceClient();

    if (!res.ok) {
      const reason =
        data?.errorMessage || data?.message || `Erreur PawaPay (${res.status})`;
      console.error('PawaPay a refusé le retrait:', res.status, JSON.stringify(data));
      await finalizePayout(payoutId, 'FAILED', reason);
      return json({ error: `PawaPay a refusé le retrait : ${reason}` }, 502);
    }

    const status = String(data.status || 'ACCEPTED');
    console.log('PawaPay réponse retrait:', status, payoutId);

    if (status === 'REJECTED' || status === 'FAILED') {
      const reason =
        data?.failureReason?.failureMessage || data?.failureReason || 'Paiement refusé par PawaPay';
      await finalizePayout(payoutId, 'FAILED', String(reason));
      return json({ error: `Retrait refusé : ${reason}` }, 400);
    }

    if (status === 'DUPLICATE_IGNORED') {
      const check = await getPayoutStatus(payoutId, token);
      if (check.status === 'COMPLETED' || check.status === 'FAILED' || check.status === 'REJECTED') {
        await finalizePayout(payoutId, check.status, check.failureReason);
        if (check.status !== 'COMPLETED') {
          return json({ error: 'Le retrait a échoué. Le montant est revenu sur votre solde.' }, 502);
        }
        return json({ status: 'COMPLETED', payoutId, amount });
      }
      return json({ status: 'PENDING', payoutId, amount, message: 'Retrait en cours.' }, 202);
    }

    if (status === 'COMPLETED') {
      await finalizePayout(payoutId, 'COMPLETED');
      return json({ status: 'COMPLETED', payoutId, amount });
    }

    // ACCEPTED, ENQUEUED, SUBMITTED : le retrait est en cours chez PawaPay.
    await db
      .from('withdrawals')
      .update({ status: 'processing', updated_at: new Date().toISOString() })
      .eq('payout_id', payoutId)
      .eq('status', 'pending');

    return json({ status, payoutId, amount });
  } catch (error) {
    console.error('Erreur fonction pawapay-payout:', error);
    return json({ error: 'Erreur serveur PawaPay' }, 500);
  }
});
