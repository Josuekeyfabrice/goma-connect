// Fonction serveur Supabase pour les rappels (callbacks) PawaPay (GOMACASCADE)
// PawaPay envoie un POST ici quand un paiement atteint un statut final.
// Cette fonction est publique (verify_jwt = false dans supabase/config.toml)
// car PawaPay n'a pas de jeton Supabase. Elle ne fait que mettre à jour
// la transaction correspondant au depositId. Elle répond toujours 200.
//
// URL à mettre dans PawaPay (Developers > Callback URLs) :
// https://gokvroabolkdjtbczicd.supabase.co/functions/v1/pawapay-callback
//
// Déploiement: npx supabase functions deploy pawapay-callback

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { status: 200 });

  // Test simple de disponibilité (GET)
  if (req.method === 'GET') return json({ ok: true });

  if (req.method !== 'POST') return json({ ok: true });

  try {
    const body = await req.json().catch(() => ({}));
    const depositId = typeof body.depositId === 'string' ? body.depositId : '';
    const status = typeof body.status === 'string' ? body.status : '';

    console.log('Callback PawaPay reçu:', depositId, status);

    if (!depositId || !status) return json({ ok: true });

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    if (status === 'COMPLETED') {
      // Paiement réussi : la transaction passe en "payé", fonds en séquestre.
      await supabase
        .from('transactions')
        .update({ status: 'paid', escrow_status: 'held' })
        .eq('deposit_id', depositId)
        .eq('status', 'pending');
    } else if (status === 'FAILED' || status === 'REJECTED') {
      // Paiement refusé : la transaction est annulée.
      await supabase
        .from('transactions')
        .update({ status: 'cancelled', escrow_status: 'refunded' })
        .eq('deposit_id', depositId)
        .eq('status', 'pending');
    }
    // ACCEPTED, PROCESSING, DUPLICATE : rien à changer pour l'instant.

    return json({ ok: true });
  } catch (error) {
    console.error('Erreur callback PawaPay:', error);
    // Toujours répondre 200 pour éviter que PawaPay renvoie le rappel 8 fois.
    return json({ ok: true });
  }
});
