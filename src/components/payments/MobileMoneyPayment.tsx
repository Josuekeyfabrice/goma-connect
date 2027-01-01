import { useEffect, useState } from 'react';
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
import { Loader2, CheckCircle2, AlertCircle, Copy, Upload } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

interface MobileMoneyPaymentProps {
  amount: number;
  description: string;
  transactionId?: string;
  onSuccess: () => void;
  onCancel?: () => void;
}

type Network = 'VODACOM_MPESA_COD' | 'AIRTEL_COD' | 'ORANGE_COD';

interface PaymentNumber {
  network: Network;
  phone: string;
  account_name: string;
}

const NETWORK_NAMES: Record<Network, string> = {
  VODACOM_MPESA_COD: 'M-Pesa (Vodacom)',
  AIRTEL_COD: 'Airtel Money',
  ORANGE_COD: 'Orange Money',
};

const MAX_FILE_MB = 5;

// Paiement Mobile Money manuel :
// 1. Le client envoie l'argent sur le numéro GOMACASCADE affiché.
// 2. Le client envoie la capture et le numéro de transaction.
// 3. L'équipe vérifie et confirme le paiement dans /admin.
export const MobileMoneyPayment = ({
  amount,
  description,
  transactionId,
  onSuccess,
  onCancel,
}: MobileMoneyPaymentProps) => {
  const { toast } = useToast();
  const { user } = useAuth();

  const [numbers, setNumbers] = useState<PaymentNumber[]>([]);
  const [loadingNumbers, setLoadingNumbers] = useState(true);
  const [network, setNetwork] = useState<Network | null>(null);
  const [reference, setReference] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [sent, setSent] = useState(false);

  const orderCode = transactionId ? `GOMA-${transactionId.slice(0, 8).toUpperCase()}` : '';

  useEffect(() => {
    const load = async () => {
      const { data, error } = await (supabase as any)
        .from('payment_numbers')
        .select('network, phone, account_name, is_active')
        .eq('is_active', true);

      if (!error && data) {
        const list = data as PaymentNumber[];
        setNumbers(list);
        if (list.length > 0) setNetwork(list[0].network);
      }
      setLoadingNumbers(false);
    };
    load();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: 'Copié', description: text });
    } catch {
      toast({ title: 'Copie impossible', description: 'Copiez le numéro à la main.' });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] || null;
    setFile(picked);
    setPreviewUrl(picked ? URL.createObjectURL(picked) : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!transactionId || !user) {
      setErrorMessage('Transaction introuvable. Rechargez la page.');
      return;
    }
    if (!network) {
      setErrorMessage('Choisissez le numéro sur lequel vous avez envoyé l\'argent.');
      return;
    }
    if (reference.trim().length < 3) {
      setErrorMessage('Entrez le numéro de la transaction Mobile Money (dans le SMS).');
      return;
    }
    if (!file) {
      setErrorMessage('Ajoutez la capture de paiement.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      setErrorMessage('La capture doit être une image (photo ou capture d\'écran).');
      return;
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setErrorMessage(`La capture est trop grande. Maximum ${MAX_FILE_MB} Mo.`);
      return;
    }

    setSubmitting(true);
    setErrorMessage('');

    try {
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${user.id}/${transactionId}-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('payment-proofs')
        .upload(path, file, { upsert: false, contentType: file.type });

      if (uploadError) {
        throw new Error("La capture n'a pas pu être envoyée. Réessayez.");
      }

      const { error: rpcError } = await (supabase as any).rpc('submit_payment_proof', {
        p_transaction_id: transactionId,
        p_proof_url: path,
        p_reference: reference.trim(),
        p_network: network,
      });

      if (rpcError) {
        throw new Error(rpcError.message || "La preuve n'a pas pu être enregistrée.");
      }

      setSent(true);
      toast({
        title: 'Preuve envoyée',
        description: "L'équipe vérifie votre paiement.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Une erreur est survenue';
      setErrorMessage(message);
      toast({ title: 'Envoi impossible', description: message, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={(open) => { if (!open && !submitting) onCancel?.(); }}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Paiement Mobile Money</DialogTitle>
          <DialogDescription>
            {description} · Montant à envoyer :{' '}
            <span className="font-bold text-primary">{amount}$</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-4">
          {loadingNumbers && (
            <div className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          )}

          {!loadingNumbers && !sent && numbers.length === 0 && (
            <div className="space-y-4 text-center py-4">
              <AlertCircle className="h-12 w-12 text-amber-500 mx-auto" />
              <p className="text-sm text-muted-foreground">
                Les numéros de paiement ne sont pas encore affichés. Contactez le support
                GOMACASCADE sur WhatsApp pour terminer votre paiement.
              </p>
              <Button variant="outline" onClick={onCancel} className="w-full">
                Fermer
              </Button>
            </div>
          )}

          {!loadingNumbers && !sent && numbers.length > 0 && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <p className="text-sm font-semibold">1. Envoyez {amount}$ à l'un de ces numéros</p>
                <p className="text-xs text-muted-foreground">
                  Touchez le numéro sur lequel vous avez envoyé l'argent.
                </p>
                {numbers.map((n) => (
                  <div
                    key={n.network}
                    role="button"
                    tabIndex={0}
                    onClick={() => { if (!submitting) setNetwork(n.network); }}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setNetwork(n.network); }}
                    className={`rounded-lg border-2 p-3 space-y-1 cursor-pointer ${
                      network === n.network ? 'border-primary bg-primary/5' : 'border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm">
                        {NETWORK_NAMES[n.network] || n.network}
                        {network === n.network && (
                          <span className="ml-2 text-xs font-medium text-primary">J'ai envoyé ici</span>
                        )}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(e) => { e.stopPropagation(); copyText(n.phone); }}
                      >
                        <Copy className="mr-1 h-3 w-3" /> Copier
                      </Button>
                    </div>
                    <p className="text-lg font-bold text-primary">{n.phone}</p>
                    <p className="text-xs text-muted-foreground">Compte : {n.account_name}</p>
                  </div>
                ))}
                {orderCode && (
                  <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800">
                    <span className="font-semibold">Référence de la commande :</span> {orderCode}.
                    Mettez ce code dans le motif de l'envoi si votre téléphone le demande.
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold">2. Envoyez votre preuve</p>
                <Label htmlFor="payment-reference">Numéro de transaction (dans le SMS)</Label>
                <Input
                  id="payment-reference"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Ex : MP240101.1234.A56789"
                  disabled={submitting}
                />
                <Label htmlFor="payment-proof">Capture de paiement</Label>
                <Input
                  id="payment-proof"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  disabled={submitting}
                />
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Capture de paiement"
                    className="mt-2 max-h-48 rounded-lg border object-contain"
                  />
                )}
                <p className="text-xs text-muted-foreground">
                  Prenez une photo ou une capture du SMS de confirmation ou du message Mobile Money.
                </p>
              </div>

              {errorMessage && (
                <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={onCancel}
                  disabled={submitting}
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 gradient-primary text-white"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Envoi...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      Envoyer la preuve
                    </>
                  )}
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                L'équipe GOMACASCADE vérifie votre paiement sur son téléphone. Ensuite, votre argent
                est bloqué en séquestre et vous pouvez suivre la commande dans « Mes Transactions ».
              </p>
            </form>
          )}

          {sent && (
            <div className="space-y-4 text-center py-4">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="font-bold text-green-600">Preuve envoyée</h3>
              <p className="text-sm text-muted-foreground">
                L'équipe vérifie votre paiement. Le statut de la commande change en « Payé » dès que
                le paiement est confirmé. Suivez-la dans « Mes Transactions ».
              </p>
              <Button onClick={onSuccess} className="w-full gradient-primary text-white">
                Voir mes transactions
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
