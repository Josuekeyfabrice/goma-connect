import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useTransactions } from '@/hooks/useTransactions';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Product } from '@/types/database';
import { MobileMoneyPayment } from '@/components/payments/MobileMoneyPayment';

interface SecureBuyButtonProps {
  product: Product;
  onSuccess?: () => void;
}

export const SecureBuyButton = ({ product, onSuccess }: SecureBuyButtonProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { createTransaction, loading } = useTransactions();
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<'confirm' | 'success'>('confirm');
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [transactionId, setTransactionId] = useState<string | null>(null);

  const handleBuyClick = () => {
    if (!user) {
      toast({
        title: "Connexion requise",
        description: "Veuillez vous connecter pour acheter",
        variant: "destructive",
      });
      return;
    }

    if (user.id === product.seller_id) {
      toast({
        title: "Erreur",
        description: "Vous ne pouvez pas acheter votre propre produit",
        variant: "destructive",
      });
      return;
    }

    setStep('confirm');
    setIsOpen(true);
  };

  const handleConfirmPurchase = async () => {
    if (!user) return;

    // Crée la transaction en attente. Elle passera en "payé" seulement
    // après la vérification du paiement par l'équipe GOMACASCADE.
    const transaction = await createTransaction(
      user.id,
      product.seller_id,
      product.id,
      product.price,
      'Mobile Money'
    );

    if (transaction) {
      setTransactionId(transaction.id);
      setIsOpen(false);
      setPaymentOpen(true);
    } else {
      toast({
        title: "Erreur",
        description: "Impossible de créer la transaction",
        variant: "destructive",
      });
    }
  };

  const handlePaymentSuccess = () => {
    setPaymentOpen(false);
    setStep('success');
    setIsOpen(true);
    toast({
      title: "Preuve envoyée",
      description: "L'équipe vérifie votre paiement.",
    });

    setTimeout(() => {
      setIsOpen(false);
      setStep('confirm');
      setTransactionId(null);
      onSuccess?.();
    }, 3000);
  };

  const handlePaymentCancel = () => {
    setPaymentOpen(false);
    setStep('confirm');
    setIsOpen(true);
    toast({
      title: "Paiement annulé",
      description: "Vous pouvez reprendre le paiement dans « Mes transactions ».",
    });
  };

  return (
    <>
      <Button
        onClick={handleBuyClick}
        className="w-full gradient-primary text-white text-lg h-12 font-bold"
      >
        <ShieldCheck className="mr-2 h-5 w-5" />
        Acheter de manière sécurisée
      </Button>

      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          setIsOpen(open);
          if (!open) setStep('confirm');
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Achat Sécurisé</DialogTitle>
            <DialogDescription>
              Votre paiement est protégé par notre système de séquestre.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {step === 'confirm' && (
              <>
                <div className="space-y-4">
                  <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
                    <h3 className="font-bold mb-2">{product.name}</h3>
                    <p className="text-2xl font-bold text-primary mb-4">{product.price}$</p>

                    <div className="space-y-2 text-sm">
                      <div className="flex items-start gap-2">
                        <ShieldCheck className="h-4 w-4 text-primary mt-0.5" />
                        <span>Vos fonds seront bloqués en toute sécurité</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <ShieldCheck className="h-4 w-4 text-primary mt-0.5" />
                        <span>Libérés uniquement après confirmation de réception</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <ShieldCheck className="h-4 w-4 text-primary mt-0.5" />
                        <span>Remboursement garanti en cas de litige</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-blue-50 p-3 rounded-lg border border-blue-200 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-blue-700">
                      Le paiement se fait par Mobile Money. Envoyez l'argent au numéro GOMACASCADE
                      affiché, puis envoyez la capture de paiement. L'équipe vérifie et bloque votre
                      argent en séquestre. Après le paiement, vous aurez 48h pour confirmer la réception.
                    </p>
                  </div>
                </div>

                <Button
                  onClick={handleConfirmPurchase}
                  disabled={loading}
                  className="w-full gradient-primary text-white"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Traitement...
                    </>
                  ) : (
                    "Payer par Mobile Money"
                  )}
                </Button>
              </>
            )}

            {step === 'success' && (
              <div className="space-y-4 text-center py-4">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="h-8 w-8 text-green-600" />
                </div>
                <h3 className="font-bold text-green-600">Preuve envoyée !</h3>
                <p className="text-sm text-muted-foreground">
                  L'équipe vérifie votre paiement de {product.price}$. Votre argent est bloqué en
                  séquestre dès que le paiement est confirmé.
                </p>
                <Badge className="bg-green-100 text-green-700 border-green-200">
                  En vérification
                </Badge>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {paymentOpen && transactionId && (
        <MobileMoneyPayment
          amount={product.price}
          description={`Achat ${product.name}`}
          transactionId={transactionId}
          onSuccess={handlePaymentSuccess}
          onCancel={handlePaymentCancel}
        />
      )}
    </>
  );
};
