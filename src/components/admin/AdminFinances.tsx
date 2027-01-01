import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Percent, Wallet, ArrowDownToLine, Clock, CheckCircle2, XCircle, Eye, Save } from 'lucide-react';

interface TxRow {
  id: string;
  created_at: string;
  amount: number;
  platform_fee: number | null;
  seller_amount: number | null;
  status: string;
  seller_id: string;
  buyer_id: string;
  product_id: string | null;
  payment_proof_url: string | null;
  payment_reference: string | null;
  payment_network: string | null;
  payment_submitted_at: string | null;
  payment_rejection_reason: string | null;
}

interface WithdrawalRow {
  id: string;
  user_id: string;
  amount: number;
  phone: string;
  correspondent: string;
  status: string;
  failure_reason: string | null;
  created_at: string;
}

interface WalletRow {
  user_id: string;
  available_balance: number;
  total_earned: number;
  total_withdrawn: number;
}

type Network = 'VODACOM_MPESA_COD' | 'AIRTEL_COD' | 'ORANGE_COD';

interface PaymentNumberRow {
  network: Network;
  phone: string;
  account_name: string;
  is_active: boolean;
}

const NETWORKS: Record<string, string> = {
  VODACOM_MPESA_COD: 'M-Pesa (Vodacom)',
  AIRTEL_COD: 'Airtel Money',
  ORANGE_COD: 'Orange Money',
};

const NETWORK_LIST: Network[] = ['VODACOM_MPESA_COD', 'AIRTEL_COD', 'ORANGE_COD'];

const money = (n: number) => `${Number(n || 0).toFixed(2)} $`;

const AdminFinances = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [commissionRate, setCommissionRate] = useState(0.05);
  const [minWithdrawal, setMinWithdrawal] = useState(1);
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [products, setProducts] = useState<Record<string, string>>({});
  const [numbers, setNumbers] = useState<PaymentNumberRow[]>([]);
  const [savingNetwork, setSavingNetwork] = useState<Network | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const db = supabase as any;
      const [txRes, wdRes, walletRes, settingsRes, profilesRes, productsRes, numbersRes] = await Promise.all([
        db.from('transactions').select('*').order('created_at', { ascending: false }),
        db.from('withdrawals').select('*').order('created_at', { ascending: false }),
        db.from('seller_wallets').select('*'),
        db.from('platform_settings').select('commission_rate, min_withdrawal').eq('id', 1).maybeSingle(),
        supabase.from('profiles').select('user_id, full_name, phone'),
        supabase.from('products').select('id, name'),
        db.from('payment_numbers').select('network, phone, account_name, is_active'),
      ]);

      setTransactions((txRes.data || []) as TxRow[]);
      setWithdrawals((wdRes.data || []) as WithdrawalRow[]);
      setWallets((walletRes.data || []) as WalletRow[]);

      if (settingsRes.data) {
        setCommissionRate(Number(settingsRes.data.commission_rate) || 0);
        setMinWithdrawal(Number(settingsRes.data.min_withdrawal) || 0);
      }

      const nameMap: Record<string, string> = {};
      const phoneMap: Record<string, string> = {};
      (profilesRes.data || []).forEach((p: { user_id: string; full_name: string | null; phone: string | null }) => {
        nameMap[p.user_id] = p.full_name || 'Sans nom';
        if (p.phone) phoneMap[p.user_id] = p.phone;
      });
      setNames(nameMap);
      setPhones(phoneMap);

      const productMap: Record<string, string> = {};
      (productsRes.data || []).forEach((p: { id: string; name: string }) => {
        productMap[p.id] = p.name;
      });
      setProducts(productMap);

      const existing = (numbersRes.data || []) as PaymentNumberRow[];
      setNumbers(
        NETWORK_LIST.map((n) => {
          const row = existing.find((r) => r.network === n);
          return row || { network: n, phone: '', account_name: '', is_active: true };
        })
      );
    } catch (error) {
      console.error('Erreur chargement finances:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const run = async (fn: () => Promise<{ error: any }>, success: string, id: string) => {
    setBusyId(id);
    try {
      const { error } = await fn();
      if (error) throw error;
      toast({ title: 'Succès', description: success });
      await loadData();
    } catch (error) {
      toast({
        title: 'Action impossible',
        description: error instanceof Error ? error.message : "L'action n'a pas pu être enregistrée",
        variant: 'destructive',
      });
    } finally {
      setBusyId(null);
    }
  };

  const confirmPayment = (tx: TxRow) => {
    const ok = window.confirm(
      `Avez-vous bien reçu ${money(Number(tx.amount))} sur votre téléphone ?\n\nNuméro de transaction : ${tx.payment_reference || '-'}`
    );
    if (!ok) return;
    run(
      () => (supabase as any).rpc('admin_confirm_payment', { p_transaction_id: tx.id }),
      'Paiement confirmé. Les fonds sont en séquestre.',
      tx.id
    );
  };

  const rejectPayment = (tx: TxRow) => {
    const reason = window.prompt('Pourquoi rejetez-vous ce paiement ?');
    if (reason === null) return;
    run(
      () =>
        (supabase as any).rpc('admin_reject_payment', {
          p_transaction_id: tx.id,
          p_reason: reason || 'Paiement non reçu',
        }),
      'Paiement rejeté. Le client peut envoyer une nouvelle preuve.',
      tx.id
    );
  };

  const viewProof = async (path: string) => {
    const { data, error } = await supabase.storage
      .from('payment-proofs')
      .createSignedUrl(path, 600);
    if (error || !data?.signedUrl) {
      toast({ title: 'Capture introuvable', variant: 'destructive' });
      return;
    }
    setProofUrl(data.signedUrl);
  };

  const markWithdrawalPaid = (w: WithdrawalRow) =>
    run(
      () => (supabase as any).rpc('admin_mark_withdrawal_paid', { p_withdrawal_id: w.id }),
      'Retrait marqué comme payé.',
      w.id
    );

  const rejectWithdrawal = (w: WithdrawalRow) => {
    const reason = window.prompt('Pourquoi refusez-vous ce retrait ?');
    if (reason === null) return;
    run(
      () =>
        (supabase as any).rpc('admin_reject_withdrawal', {
          p_withdrawal_id: w.id,
          p_reason: reason || 'Retrait refusé',
        }),
      'Retrait refusé. Le montant revient au vendeur.',
      w.id
    );
  };

  const updateNumber = (network: Network, patch: Partial<PaymentNumberRow>) => {
    setNumbers((rows) => rows.map((r) => (r.network === network ? { ...r, ...patch } : r)));
  };

  const saveNumber = async (n: PaymentNumberRow) => {
    setSavingNetwork(n.network);
    try {
      const { error } = await (supabase as any).rpc('admin_set_payment_number', {
        p_network: n.network,
        p_phone: n.phone,
        p_account_name: n.account_name,
        p_is_active: n.is_active,
      });
      if (error) throw error;
      toast({ title: 'Numéro enregistré', description: NETWORKS[n.network] });
      await loadData();
    } catch (error) {
      toast({
        title: 'Enregistrement impossible',
        description: error instanceof Error ? error.message : 'Vérifiez le numéro et le nom du compte.',
        variant: 'destructive',
      });
    } finally {
      setSavingNetwork(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const pendingPayments = transactions.filter((t) => t.status === 'pending' && t.payment_submitted_at);
  const completedSales = transactions.filter(t => t.status === 'completed');
  const totalCommission = completedSales.reduce((sum, t) => sum + Number(t.platform_fee || 0), 0);
  const totalSales = completedSales.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const totalWithdrawn = withdrawals
    .filter(w => w.status === 'completed')
    .reduce((sum, w) => sum + Number(w.amount || 0), 0);
  const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending' || w.status === 'processing');
  const pendingAmount = pendingWithdrawals.reduce((sum, w) => sum + Number(w.amount || 0), 0);
  const sellerBalances = wallets.reduce((sum, w) => sum + Number(w.available_balance || 0), 0);

  return (
    <div className="space-y-6">
      <Dialog open={!!proofUrl} onOpenChange={(open) => { if (!open) setProofUrl(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Capture de paiement</DialogTitle>
          </DialogHeader>
          {proofUrl && (
            <a href={proofUrl} target="_blank" rel="noopener noreferrer">
              <img
                src={proofUrl}
                alt="Capture de paiement"
                className="w-full max-h-[70vh] object-contain rounded-lg border"
              />
            </a>
          )}
          <p className="text-xs text-muted-foreground">
            Touchez l'image pour l'ouvrir en grand.
          </p>
        </DialogContent>
      </Dialog>

      {/* Paiements Mobile Money à vérifier */}
      <div>
        <h2 className="text-xl font-bold mb-1">Paiements Mobile Money à vérifier</h2>
        <p className="text-sm text-muted-foreground mb-3">
          Vérifiez l'argent reçu sur votre téléphone. Regardez le montant, le numéro de transaction
          et la capture. Puis confirmez ou rejetez.
        </p>
        {pendingPayments.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="p-4 text-center text-muted-foreground">
              Aucune preuve de paiement en attente.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {pendingPayments.map((t) => (
              <Card key={t.id} className="border-amber-300">
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold">
                        {money(Number(t.amount))} · {t.product_id ? products[t.product_id] || 'Produit' : 'Produit'}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Client : {names[t.buyer_id] || '-'} ·{' '}
                        {new Date(t.payment_submitted_at || t.created_at).toLocaleString('fr-FR', {
                          day: '2-digit',
                          month: 'long',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <Badge variant="secondary">À vérifier</Badge>
                  </div>
                  <div className="grid gap-1 text-sm">
                    <p>
                      <span className="text-muted-foreground">Téléphone client :</span>{' '}
                      {phones[t.buyer_id] ? (
                        <a href={`tel:${phones[t.buyer_id]}`} className="font-semibold underline">
                          {phones[t.buyer_id]}
                        </a>
                      ) : (
                        '-'
                      )}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Réseau :</span>{' '}
                      {t.payment_network ? NETWORKS[t.payment_network] || t.payment_network : '-'}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Numéro de transaction :</span>{' '}
                      <span className="font-semibold">{t.payment_reference || '-'}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">Commande : {t.id}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {t.payment_proof_url && (
                      <Button size="sm" variant="outline" onClick={() => viewProof(t.payment_proof_url!)}>
                        <Eye className="mr-1 h-4 w-4" /> Voir la capture
                      </Button>
                    )}
                    <Button
                      size="sm"
                      disabled={busyId === t.id}
                      onClick={() => confirmPayment(t)}
                      className="bg-green-600 hover:bg-green-700 text-white"
                    >
                      <CheckCircle2 className="mr-1 h-4 w-4" /> Confirmer le paiement
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === t.id}
                      onClick={() => rejectPayment(t)}
                      className="border-red-300 text-red-700 hover:bg-red-50"
                    >
                      <XCircle className="mr-1 h-4 w-4" /> Rejeter
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Numéros Mobile Money */}
      <div>
        <h2 className="text-xl font-bold mb-1">Numéros Mobile Money à afficher</h2>
        <p className="text-sm text-muted-foreground mb-3">
          Ces numéros apparaissent sur l'écran de paiement des clients. Mettez un numéro actif pour
          chaque réseau. Désactivez un numéro pour le cacher.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {numbers.map((n) => (
            <Card key={n.network}>
              <CardContent className="p-4 space-y-2">
                <p className="font-bold">{NETWORKS[n.network]}</p>
                <div className="space-y-1">
                  <Label htmlFor={`phone-${n.network}`}>Numéro</Label>
                  <Input
                    id={`phone-${n.network}`}
                    value={n.phone}
                    onChange={(e) => updateNumber(n.network, { phone: e.target.value })}
                    placeholder="+243 8X XXX XXXX"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`name-${n.network}`}>Nom du compte</Label>
                  <Input
                    id={`name-${n.network}`}
                    value={n.account_name}
                    onChange={(e) => updateNumber(n.network, { account_name: e.target.value })}
                    placeholder="Ex : Josué K."
                  />
                </div>
                <label className="flex items-center gap-2 text-sm pt-1">
                  <input
                    type="checkbox"
                    checked={n.is_active}
                    onChange={(e) => updateNumber(n.network, { is_active: e.target.checked })}
                  />
                  Afficher aux clients
                </label>
                <Button
                  size="sm"
                  className="w-full"
                  disabled={
                    savingNetwork === n.network ||
                    !n.phone.trim() ||
                    !n.account_name.trim()
                  }
                  onClick={() => saveNumber(n)}
                >
                  {savingNetwork === n.network ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-1 h-4 w-4" />
                  )}
                  Enregistrer
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Commission gagnée</p>
                <p className="text-2xl font-bold">{money(totalCommission)}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {money(totalSales)} de ventes · taux {(commissionRate * 100).toFixed(1)} %
                </p>
              </div>
              <Percent className="h-8 w-8 text-green-600 opacity-30" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Déjà retirés</p>
                <p className="text-2xl font-bold">{money(totalWithdrawn)}</p>
                <p className="text-xs text-muted-foreground mt-1">retraits terminés</p>
              </div>
              <ArrowDownToLine className="h-8 w-8 text-blue-600 opacity-30" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Retraits en attente</p>
                <p className="text-2xl font-bold">{money(pendingAmount)}</p>
                <p className="text-xs text-muted-foreground mt-1">{pendingWithdrawals.length} demande(s)</p>
              </div>
              <Clock className="h-8 w-8 text-amber-600 opacity-30" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Solde dû aux vendeurs</p>
                <p className="text-2xl font-bold">{money(sellerBalances)}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  retrait minimum {money(minWithdrawal)}
                </p>
              </div>
              <Wallet className="h-8 w-8 text-primary opacity-30" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="text-xl font-bold mb-3">Commissions par vente</h2>
        <div className="bg-card border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted">
                <tr>
                  <th className="text-left p-4 font-medium">Date</th>
                  <th className="text-left p-4 font-medium">Produit</th>
                  <th className="text-left p-4 font-medium">Vendeur</th>
                  <th className="text-left p-4 font-medium">Vente</th>
                  <th className="text-left p-4 font-medium">Commission</th>
                  <th className="text-left p-4 font-medium">Part vendeur</th>
                </tr>
              </thead>
              <tbody>
                {completedSales.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-4 text-center text-muted-foreground">
                      Aucune vente terminée pour le moment.
                    </td>
                  </tr>
                ) : (
                  completedSales.map((t) => (
                    <tr key={t.id} className="border-t">
                      <td className="p-4 whitespace-nowrap">
                        {new Date(t.created_at).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="p-4">{t.product_id ? products[t.product_id] || '-' : '-'}</td>
                      <td className="p-4">{names[t.seller_id] || '-'}</td>
                      <td className="p-4 whitespace-nowrap">{money(t.amount)}</td>
                      <td className="p-4 whitespace-nowrap font-medium text-green-700">
                        {money(Number(t.platform_fee || 0))}
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        {money(Number(t.seller_amount ?? Number(t.amount || 0) - Number(t.platform_fee || 0)))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold mb-1">Retraits des vendeurs</h2>
        <p className="text-sm text-muted-foreground mb-3">
          Envoyez l'argent par Mobile Money au numéro indiqué. Puis appuyez sur « Marquer comme payé ».
        </p>
        <div className="bg-card border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted">
                <tr>
                  <th className="text-left p-4 font-medium">Date</th>
                  <th className="text-left p-4 font-medium">Vendeur</th>
                  <th className="text-left p-4 font-medium">Téléphone</th>
                  <th className="text-left p-4 font-medium">Réseau</th>
                  <th className="text-left p-4 font-medium">Montant</th>
                  <th className="text-left p-4 font-medium">Statut</th>
                  <th className="text-left p-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-4 text-center text-muted-foreground">
                      Aucun retrait pour le moment.
                    </td>
                  </tr>
                ) : (
                  withdrawals.map((w) => (
                    <tr key={w.id} className="border-t">
                      <td className="p-4 whitespace-nowrap">
                        {new Date(w.created_at).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="p-4">{names[w.user_id] || '-'}</td>
                      <td className="p-4 whitespace-nowrap">{w.phone}</td>
                      <td className="p-4">{NETWORKS[w.correspondent] || w.correspondent}</td>
                      <td className="p-4 whitespace-nowrap">{money(w.amount)}</td>
                      <td className="p-4">
                        <Badge
                          variant={
                            w.status === 'completed'
                              ? 'default'
                              : w.status === 'failed'
                              ? 'destructive'
                              : 'secondary'
                          }
                        >
                          {w.status === 'completed'
                            ? 'Payé'
                            : w.status === 'failed'
                            ? 'Refusé'
                            : w.status === 'processing'
                            ? 'En cours'
                            : "En attente d'envoi"}
                        </Badge>
                        {w.status === 'failed' && w.failure_reason && (
                          <p className="text-xs text-muted-foreground mt-1">{w.failure_reason}</p>
                        )}
                      </td>
                      <td className="p-4">
                        {(w.status === 'pending' || w.status === 'processing') && (
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              disabled={busyId === w.id}
                              onClick={() => markWithdrawalPaid(w)}
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              <CheckCircle2 className="mr-1 h-4 w-4" /> Marquer comme payé
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === w.id}
                              onClick={() => rejectWithdrawal(w)}
                              className="border-red-300 text-red-700 hover:bg-red-50"
                            >
                              <XCircle className="mr-1 h-4 w-4" /> Refuser
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminFinances;
