import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) || '';

export const pushSupported = () =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

const urlBase64ToUint8Array = (base64String: string) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
};

// Abonne le téléphone aux notifications push et enregistre l'abonnement dans Supabase.
// Le serveur peut ensuite envoyer une notification même si l'application est fermée.
export const usePushNotifications = () => {
  const { user } = useAuth();
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  );
  const [busy, setBusy] = useState(false);

  const syncSubscription = useCallback(async (): Promise<boolean> => {
    if (!user || !pushSupported() || Notification.permission !== 'granted') return false;
    if (!VAPID_PUBLIC_KEY) {
      console.error('Clé publique VAPID manquante');
      return false;
    }

    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const json = subscription.toJSON();
    const { error } = await (supabase as any)
      .from('push_subscriptions')
      .upsert(
        {
          user_id: user.id,
          endpoint: subscription.endpoint,
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
        },
        { onConflict: 'endpoint' }
      );

    if (error) {
      console.error('Erreur enregistrement abonnement push:', error.message);
      return false;
    }
    return true;
  }, [user]);

  // Si la permission est déjà accordée, enregistrer l'abonnement à la connexion.
  useEffect(() => {
    if (!user) return;
    syncSubscription().catch((e) => console.error('syncSubscription', e));
  }, [user, syncSubscription]);

  // À appeler depuis un bouton (geste de l'utilisateur).
  const enableNotifications = useCallback(async (): Promise<boolean> => {
    if (!pushSupported() || !VAPID_PUBLIC_KEY) return false;
    setBusy(true);
    try {
      let perm = Notification.permission;
      if (perm === 'default') perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') return false;
      return await syncSubscription();
    } catch (e) {
      console.error('enableNotifications', e);
      return false;
    } finally {
      setBusy(false);
    }
  }, [syncSubscription]);

  return { permission, busy, enableNotifications, supported: pushSupported() };
};
