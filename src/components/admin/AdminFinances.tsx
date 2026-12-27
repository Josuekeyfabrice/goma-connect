import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Percent, Wallet, ArrowDownToLine, Clock } from 'lucide-react';

interface TxRow {
  id: string;
  created_at: string;
  amount: number;
  platform_fee: number | null;
  seller_amount: number | null;
  status: string;
  seller_id: string;
  product_id: string | null;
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

const NETWORKS: Record<string, string> = {
  VODACOM_MPESA_COD: 'M-Pesa (Vodacom)',
  AIRTEL_COD: 'Airtel Money',
  ORANGE_COD: 'Orange Money',
};

const money = (n: number) => `${Number(n || 0).toFixed(2)} $`;

const AdminFinances = () => {
  const [loading, setLoading] = useState(true);
  const [commissionRate, setCommissionRate] = useState(0.05);
  const [minWithdrawal, setMinWithdrawal] = useState(1);
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [products, setProducts] = useState<Record<string, string>>({});

  useEffect(() => {
    const load = async () => {
      try {
        const db = supabase as any;
        const [txRes, wdRes, walletRes, settingsRes, profilesRes, productsRes] = await Promise.all([
          db.from('transactions').select('*').order('created_at', { ascending: false }),
          db.from('withdrawals').select('*').order('created_at', { ascending: false }),
          db.from('seller_wallets').select('*'),
          db.from('platform_settings').select('commission_rate, min_withdrawal').eq('id', 1).maybeSingle(),
          supabase.from('profiles').select('user_id, full_name'),
          supabase.from('products').select('id, name'),
        ]);

        setTransactions((txRes.data || []) as TxRow[]);
        setWithdrawals((wdRes.data || []) as WithdrawalRow[]);
        setWallets((walletRes.data || []) as WalletRow[]);

        if (settingsRes.data) {
          setCommissionRate(Number(settingsRes.data.commission_rate) || 0);
          setMinWithdrawal(Number(settingsRes.data.min_withdrawal) || 0);
        }

        const nameMap: Record<string, string> = {};
        (profilesRes.data || []).forEach((p: { user_id: string; full_name: string | null }) => {
          nameMap[p.user_id] = p.full_name || 'Sans nom';
        });
        setNames(nameMap);

        const productMap: Record<string, string> = {};
        (productsRes.data || []).forEach((p: { id: string; name: string }) => {
          productMap[p.id] = p.name;
        });
        setProducts(productMap);
      } catch (error) {
        console.error('Erreur chargement finances:', error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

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
        <h2 className="text-xl font-bold mb-3">Retraits des vendeurs</h2>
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
                </tr>
              </thead>
              <tbody>
                {withdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-4 text-center text-muted-foreground">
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
                            ? 'Terminé'
                            : w.status === 'failed'
                            ? 'Échoué'
                            : w.status === 'processing'
                            ? 'En cours'
                            : 'En attente'}
                        </Badge>
                        {w.status === 'failed' && w.failure_reason && (
                          <p className="text-xs text-muted-foreground mt-1">{w.failure_reason}</p>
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
