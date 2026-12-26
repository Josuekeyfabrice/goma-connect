import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, CheckCircle2, AlertCircle, Phone } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { pawapayService, type MobileMoneyNetwork } from '@/services/pawapay';

interface MobileMoneyPaymentProps {
  amount: number;
  description: string;
  transactionId?: string;
  onSuccess: (depositId: string) => void;
  onCancel?: () => void;
}

// PawaPay confirme le paiement sur le téléphone du client.
// On vérifie le statut toutes les 4 secondes pendant 3 minutes maximum.
const POLL_INTERVAL_MS = 4000;
const MAX_ATTEMPTS = 45;

const NETWORKS: { id: MobileMoneyNetwork; name: string; hint: string; color: string }[] = [
  { id: 'VODACOM_MPESA_COD', name: 'Vodacom / M-Pesa', hint: '081, 082, 083', color: 'bg-red-600' },
  { id: 'AIRTEL_COD', name: 'Airtel Money', hint: '097, 098, 099', color: 'bg-red-500' },
  { id: 'ORANGE_COD', name: 'Orange Money', hint: '088, 089, 090', color: 'bg-orange-500' },
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const MobileMoneyPayment = ({
  amount,
  description,
  transactionId,
  onSuccess,
  onCancel,
}: MobileMoneyPaymentProps) => {
  const { toast } = useToast();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [network, setNetwork] = useState<MobileMoneyNetwork | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'input' | 'processing' | 'success' | 'error'>('input');
  const [depositId, setDepositId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!network) {
      toast({
        title: 'Choisissez votre réseau',
        description: 'Sélectionnez Vodacom / M-Pesa, Airtel Money ou Orange Money.',
        variant: 'destructive',
      });
      return;
    }
    setLoading(true);
    setErrorMessage('');
    setStep('processing');

    try {
      const digits = phoneNumber.replace(/\D/g, '');
      if (digits.length < 9) {
        throw new Error('Numéro de téléphone invalide');
      }

      // 1. Demande de paiement réelle à PawaPay (via le serveur Supabase)
      const response = await pawapayService.initiatePayment(
        amount,
        phoneNumber,
        description,
        transactionId,
        network
      );
      setDepositId(response.depositId);

      // 2. Attendre la confirmation sur le téléphone du client
      let status = response.status;
      let attempts = 0;
      while (
        status !== 'COMPLETED' &&
        status !== 'FAILED' &&
        status !== 'REJECTED' &&
        attempts < MAX_ATTEMPTS
      ) {
        await sleep(POLL_INTERVAL_MS);
        attempts++;
        try {
          const check = await pawapayService.checkStatus(response.depositId);
          status = check.status;
        } catch (pollError) {
          // Erreur réseau passagère : on réessaie au prochain tour.
          console.warn('Statut PawaPay non disponible pour le moment', pollError);
        }
      }

      if (status === 'COMPLETED') {
        setStep('success');
        toast({
          title: "Paiement réussi",
          description: 'Votre paiement a été confirmé.',
        });
        setTimeout(() => {
          onSuccess(response.depositId);
        }, 2000);
      } else if (status === 'FAILED' || status === 'REJECTED') {
        throw new Error(
          'Le paiement a été refusé ou annulé. Votre argent n\'a pas été débité.'
        );
      } else {
        throw new Error(
          'Le paiement n\'a pas encore été confirmé. Vérifiez sur votre téléphone, puis regardez « Mes transactions » dans quelques instants.'
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Une erreur est survenue';
      setErrorMessage(message);
      setStep('error');
      toast({
        title: 'Erreur de paiement',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = () => {
    setStep('input');
    setErrorMessage('');
  };

  return (
    <Dialog open={true} onOpenChange={(open) => { if (!open && !loading) onCancel?.(); }}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Paiement Mobile Money</DialogTitle>
          <DialogDescription>
            Montant à payer : <span className="font-bold text-primary">{amount}$</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {step === 'input' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Choisissez votre réseau</Label>
                <div className="grid grid-cols-1 gap-2">
                  {NETWORKS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setNetwork(item.id)}
                      disabled={loading}
                      className={`flex items-center gap-3 rounded-lg border-2 p-3 text-left transition-all ${
                        network === item.id
                          ? 'border-primary bg-primary/10'
                          : 'border-border hover:border-primary/40'
                      }`}
                    >
                      <span className={`h-9 w-9 rounded-full flex items-center justify-center text-white text-xs font-bold ${item.color}`}>
                        {item.name.charAt(0)}
                      </span>
                      <span className="flex-1">
                        <span className="block font-semibold text-sm">{item.name}</span>
                        <span className="block text-xs text-muted-foreground">{item.hint}</span>
                      </span>
                      {network === item.id && (
                        <CheckCircle2 className="h-5 w-5 text-primary" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Numéro de téléphone</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="+243 XXX XXX XXX"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="pl-10"
                    disabled={loading}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Entrez le numéro de votre compte Mobile Money pour le réseau choisi.
                </p>
              </div>

              <div className="bg-blue-50 p-3 rounded-lg border border-blue-200 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-blue-700">
                  Vous recevrez une demande de confirmation sur votre téléphone. Entrez le code PIN pour valider.
                </p>
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={onCancel}
                  disabled={loading}
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={loading || !phoneNumber || !network}
                  className="flex-1 gradient-primary text-white"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Traitement...
                    </>
                  ) : (
                    `Payer ${amount}$`
                  )}
                </Button>
              </div>
            </form>
          )}

          {step === 'processing' && (
            <div className="space-y-4 text-center py-8">
              <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
              <h3 className="font-bold">Traitement du paiement...</h3>
              <p className="text-sm text-muted-foreground">
                Veuillez vérifier votre téléphone pour la demande de confirmation.
                Entrez votre code PIN, puis attendez ici.
              </p>
            </div>
          )}

          {step === 'success' && (
            <div className="space-y-4 text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="font-bold text-green-600">Paiement réussi !</h3>
              <p className="text-sm text-muted-foreground">
                Référence : {depositId}
              </p>
            </div>
          )}

          {step === 'error' && (
            <div className="space-y-4 text-center py-8">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="h-8 w-8 text-red-600" />
              </div>
              <h3 className="font-bold text-red-600">Erreur de paiement</h3>
              <p className="text-sm text-muted-foreground">
                {errorMessage || 'Veuillez vérifier vos informations et réessayer.'}
              </p>
              <Button
                onClick={handleRetry}
                className="w-full gradient-primary text-white"
              >
                Réessayer
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
