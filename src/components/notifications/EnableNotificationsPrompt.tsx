import { useState } from 'react';
import { Bell, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { usePushNotifications } from '@/hooks/usePushNotifications';

const DISMISS_KEY = 'gomacascade_push_prompt_dismissed';

// Bandeau qui demande l'accord pour les notifications (messages et appels,
// même quand l'application est fermée).
export const EnableNotificationsPrompt = () => {
  const { user } = useAuth();
  const { permission, busy, enableNotifications, supported } = usePushNotifications();
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DISMISS_KEY) === '1'
  );

  if (!user || !supported || permission !== 'default' || dismissed) return null;

  const handleEnable = async () => {
    const ok = await enableNotifications();
    if (ok) {
      toast.success('Notifications activées', {
        description: 'Vous recevrez les messages et les appels même application fermée.',
      });
    } else {
      toast.error('Notifications non activées', {
        description: 'Autorisez les notifications dans les réglages du navigateur.',
      });
    }
  };

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
  };

  return (
    <div className="fixed bottom-4 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border border-primary/30 bg-card p-4 shadow-2xl">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-full bg-primary/10 p-2 text-primary">
          <Bell className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-bold">Activez les notifications</p>
          <p className="text-xs text-muted-foreground">
            Recevez les messages et les appels même quand l'application est fermée.
          </p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={handleEnable} disabled={busy}>
              {busy ? 'Activation...' : 'Activer'}
            </Button>
            <Button size="sm" variant="ghost" onClick={handleDismiss}>
              Plus tard
            </Button>
          </div>
        </div>
        <button
          onClick={handleDismiss}
          aria-label="Fermer"
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
