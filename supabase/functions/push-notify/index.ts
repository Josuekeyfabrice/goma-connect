// Fonction serveur Supabase : envoie une notification push (Web Push) au destinataire
// d'un nouveau message ou d'un appel entrant, même quand l'application est fermée.
// Appelée par un déclencheur de la base (webhook interne) avec l'en-tête x-push-secret.
// Secrets : VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, PUSH_WEBHOOK_SECRET.

import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée' }, 405);

  const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');
  const got = req.headers.get('x-push-secret');
  if (!secret || got !== secret) return json({ error: 'Non autorisé' }, 401);

  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!publicKey || !privateKey) return json({ error: 'Clés VAPID manquantes' }, 500);

  let body: { type?: string; record?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'JSON invalide' }, 400);
  }

  const type = body?.type;
  const record = body?.record || {};
  const receiverId = record.receiver_id as string | undefined;
  if (!receiverId) return json({ skipped: 'no_receiver' });
  if (type === 'call' && record.status !== 'pending') return json({ skipped: 'call_not_pending' });

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  const authorId = (type === 'call' ? record.caller_id : record.sender_id) as string | undefined;
  let authorName = "Quelqu'un";
  if (authorId) {
    const { data: profile } = await admin
      .from('profiles')
      .select('full_name')
      .eq('user_id', authorId)
      .maybeSingle();
    if (profile?.full_name) authorName = profile.full_name;
  }

  const { data: subs, error } = await admin
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth')
    .eq('user_id', receiverId);
  if (error) {
    console.error('push-notify lecture abonnements:', error.message);
    return json({ error: 'Erreur lecture abonnements' }, 500);
  }
  if (!subs || subs.length === 0) return json({ sent: 0, total: 0 });

  let payload: Record<string, unknown>;
  if (type === 'seller_status') {
    const status = record.seller_status === 'approved' ? 'approved' : 'rejected';
    payload = {
      title: status === 'approved' ? 'Compte vendeur approuvé' : 'Demande vendeur refusée',
      body:
        status === 'approved'
          ? 'Vous pouvez maintenant publier vos produits sur GOMACASCADE.'
          : 'Votre demande de vendeur n\'a pas été acceptée. Contactez le support pour plus d\'informations.',
      tag: `seller-status-${record.receiver_id || 'new'}`,
      data: { type: 'seller_status', url: '/sell' },
    };
  } else if (type === 'call') {
    const callType = record.call_type === 'video' ? 'video' : 'voice';
    payload = {
      title: 'Appel entrant',
      body: `${authorName} vous appelle (${callType === 'video' ? 'vidéo' : 'vocal'})`,
      tag: `incoming-call-${record.id}`,
      data: {
        type: 'call',
        callId: record.id,
        callerId: record.caller_id,
        callType,
        url: `/call/${record.caller_id}?callId=${record.id}&type=${callType}`,
      },
    };
  } else {
    const content = String(record.content || '').replace(/\s+/g, ' ').trim();
    const short = content.length > 120 ? `${content.slice(0, 120)}…` : content;
    payload = {
      title: `Message de ${authorName}`,
      body: short || 'Nouveau message',
      tag: `message-${record.sender_id || 'new'}`,
      data: {
        type: 'message',
        senderId: record.sender_id,
        url: '/messages',
      },
    };
  }

  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') || 'mailto:josuekey565@gmail.com',
    publicKey,
    privateKey
  );

  let sent = 0;
  const toDelete: string[] = [];
  await Promise.all(
    subs.map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload)
        );
        sent++;
      } catch (e: unknown) {
        const err = e as { statusCode?: number; body?: string; message?: string };
        console.error('push-notify échec envoi:', err?.statusCode, err?.body || err?.message);
        if (err?.statusCode === 404 || err?.statusCode === 410) toDelete.push(s.endpoint);
      }
    })
  );

  if (toDelete.length > 0) {
    await admin.from('push_subscriptions').delete().in('endpoint', toDelete);
  }

  return json({ sent, removed: toDelete.length, total: subs.length });
});
