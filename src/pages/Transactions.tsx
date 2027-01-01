import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useTransactions } from '@/hooks/useTransactions';
import { supabase } from '@/integrations/supabase/client';
import type { Transaction } from '@/types/database';
import { useToast } from '@/hooks/use-toast';
import { Shield, Loader2, ShoppingBag, Store, AlertTriangle, CheckCircle2, Truck, XCircle, Wallet } from 'lucide-react';
import { MobileMoneyPayment } from '@/components/payments/MobileMoneyPayment';

interface TransactionWithProduct extends Transaction {
  product_name?: string;
  product_image?: string | null;
}

const statusLabels: Record<Transaction['status'], string> = {
  pending: 'En attente de paiement',
  paid: 'Payé (fonds en séquestre)',
  delivered: 'Livré',
  completed: 'Terminé',
  cancelled: 'Annulé',
  disputed: 'En litige',
};

const statusColors: Record<Transaction['status'], string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  paid: 'bg-blue-100 text-blue-800 border-blue-200',
  delivered: 'bg-purple-100 text-purple-800 border-purple-200',
  completed: 'bg-green-100 text-green-800 border-green-200',
  cancelled: 'bg-gray-100 text-gray-700 border-gray-200',
  disputed: 'bg-red-100 text-red-800 border-red-200',
};

const Transactions = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const {
    loading: actionLoading,
    markDelivered,
    confirmDelivery,
    cancelTransaction,
    disputeTransaction,
  } = useTransactions();

  const [transactions, setTransactions] = useState<TransactionWithProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingTransaction, setPayingTransaction] = useState<TransactionWithProduct | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [authLoading, user, navigate]);

  const fetchTransactions = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Erreur chargement transactions:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de charger vos transactions',
        variant: 'destructive',
      });
      setLoading(false);
      return;
    }

    const rows = (data || []) as Transaction[];
    const productIds = [...new Set(rows.map((t) => t.product_id))];

    let productMap = new Map<string, { name: string; images: string[] | null }>();
    if (productIds.length > 0) {
      const { data: products } = await supabase
        .from('products')
        .select('id, name, images')
        .in('id', productIds);
      productMap = new Map((products || []).map((p) => [p.id, p]));
    }

    setTransactions(
      rows.map((t) => {
        const product = productMap.get(t.product_id);
        return {
          ...t,
          product_name: product?.name,
          product_image: product?.images?.[0] || null,
        };
      })
    );
    setLoading(false);
  }, [user, toast]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const runAction = async (action: () => Promise<boolean>, successMessage: string) => {
    const ok = await action();
    if (ok) {
      toast({ title: 'Succès', description: successMessage });
      await fetchTransactions();
    } else {
      toast({
        title: 'Erreur',
        description: "L'action n'a pas pu être enregistrée",
        variant: 'destructive',
      });
    }
  };

  const handleDispute = (transaction: TransactionWithProduct) => {
    const reason = window.prompt('Décrivez le problème (litige) :');
    if (!reason) return;
    runAction(() => disputeTransaction(transaction.id, reason), 'Litige signalé');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const escrowTotal = transactions
    .filter((t) => t.escrow_status === 'held')
    .reduce((sum, t) => sum + Number(t.amount), 0);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="font-display text-3xl font-bold mb-2">Mes Transactions</h1>
            <p className="text-muted-foreground">
              Gérez vos achats et ventes sécurisés avec notre système de séquestre.
            </p>
          </div>

          {escrowTotal > 0 && (
            <Card className="mb-6 bg-primary/5 border-primary/20">
              <CardContent className="flex items-center gap-4 py-4">
                <Wallet className="h-8 w-8 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">Fonds en séquestre</p>
                  <p className="text-2xl font-bold text-primary">${escrowTotal.toFixed(2)}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : transactions.length === 0 ? (
            <Card className="bg-muted/30 border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Shield className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
                <p className="text-muted-foreground mb-2">Aucune transaction pour le moment.</p>
                <p className="text-sm text-muted-foreground">
                  Vos achats et ventes sécurisés apparaîtront ici.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {transactions.map((t) => {
                const isBuyer = user?.id === t.buyer_id;
                return (
                  <Card key={t.id}>
                    <CardContent className="p-4 space-y-4">
                      <div className="flex items-start gap-4">
                        {t.product_image ? (
                          <img
                            src={t.product_image}
                            alt={t.product_name || 'Produit'}
                            className="w-16 h-16 object-cover rounded-lg"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-lg bg-muted flex items-center justify-center">
                            {isBuyer ? (
                              <ShoppingBag className="h-6 w-6 text-muted-foreground" />
                            ) : (
                              <Store className="h-6 w-6 text-muted-foreground" />
                            )}
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <Badge variant="outline">{isBuyer ? 'Achat' : 'Vente'}</Badge>
                            <Badge className={statusColors[t.status]}>
                              {t.status === 'pending' && t.payment_submitted_at && !t.payment_rejection_reason
                                ? 'Paiement en vérification'
                                : statusLabels[t.status]}
                            </Badge>
                          </div>
                          <Link
                            to={`/product/${t.product_id}`}
                            className="font-semibold hover:underline block truncate"
                          >
                            {t.product_name || 'Produit indisponible'}
                          </Link>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(t.created_at).toLocaleDateString('fr-FR', {
                              day: '2-digit',
                              month: 'long',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                            {t.payment_method ? ` · ${t.payment_method}` : ''}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-xl font-bold text-primary">${Number(t.amount).toFixed(2)}</p>
                        </div>
                      </div>

                      {t.status === 'disputed' && t.dispute_reason && (
                        <p className="text-sm rounded-lg bg-red-50 border border-red-200 p-3 text-red-800">
                          Raison du litige : {t.dispute_reason}
                        </p>
                      )}

                      {t.status === 'pending' && isBuyer && t.payment_submitted_at && !t.payment_rejection_reason && (
                        <p className="text-sm rounded-lg bg-blue-50 border border-blue-200 p-3 text-blue-800">
                          Preuve envoyée. L'équipe vérifie votre paiement. Référence : {t.payment_reference || '-'}
                        </p>
                      )}

                      {t.status === 'pending' && isBuyer && t.payment_rejection_reason && (
                        <p className="text-sm rounded-lg bg-red-50 border border-red-200 p-3 text-red-800">
                          Paiement rejeté : {t.payment_rejection_reason}. Envoyez une nouvelle preuve ou contactez le support.
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2">
                        {isBuyer && t.status === 'pending' && !t.payment_submitted_at && (
                          <>
                            <Button
                              size="sm"
                              disabled={actionLoading}
                              onClick={() => setPayingTransaction(t)}
                            >
                              <Wallet className="mr-1 h-4 w-4" /> {t.payment_rejection_reason ? 'Renvoyer la preuve' : 'Payer maintenant'}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={actionLoading}
                              onClick={() => runAction(() => cancelTransaction(t.id), 'Transaction annulée')}
                            >
                              <XCircle className="mr-1 h-4 w-4" /> Annuler
                            </Button>
                          </>
                        )}

                        {!isBuyer && t.status === 'paid' && (
                          <Button
                            size="sm"
                            disabled={actionLoading}
                            onClick={() => runAction(() => markDelivered(t.id), 'Produit marqué comme livré')}
                          >
                            <Truck className="mr-1 h-4 w-4" /> Marquer comme livré
                          </Button>
                        )}

                        {isBuyer && t.status === 'delivered' && (
                          <Button
                            size="sm"
                            disabled={actionLoading}
                            onClick={() => runAction(() => confirmDelivery(t.id), 'Réception confirmée, fonds libérés')}
                          >
                            <CheckCircle2 className="mr-1 h-4 w-4" /> Confirmer la réception
                          </Button>
                        )}

                        {(t.status === 'paid' || t.status === 'delivered') && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionLoading}
                            onClick={() => handleDispute(t)}
                          >
                            <AlertTriangle className="mr-1 h-4 w-4" /> Signaler un litige
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>
      <Footer />

      {payingTransaction && (
        <MobileMoneyPayment
          amount={Number(payingTransaction.amount)}
          description={`Achat ${payingTransaction.product_name || 'GOMACASCADE'}`}
          transactionId={payingTransaction.id}
          onSuccess={async () => {
            setPayingTransaction(null);
            toast({
              title: 'Preuve envoyée',
              description: "L'équipe vérifie votre paiement.",
            });
            await fetchTransactions();
          }}
          onCancel={() => setPayingTransaction(null)}
        />
      )}
    </div>
  );
};

export default Transactions;
