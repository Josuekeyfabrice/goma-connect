import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Wallet as WalletIcon,
  ArrowUpRight,
  History,
  Smartphone,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  RefreshCw,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type MobileMoneyNetwork = 'VODACOM_MPESA_COD' | 'AIRTEL_COD' | 'ORANGE_COD';

interface WalletData {
  available_balance: number;
  total_earned: number;
  total_withdrawn: number;
}

interface WithdrawalRow {
  id: string;
  payout_id: string;
  amount: number;
  phone: string;
  correspondent: MobileMoneyNetwork;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  failure_reason: string | null;
  created_at: string;
}

const NETWORKS: { id: MobileMoneyNetwork; name: string; hint: string; color: string }[] = [
  { id: 'VODACOM_MPESA_COD', name: 'Vodacom / M-Pesa', hint: '081, 082, 083', color: 'bg-red-600' },
  { id: 'AIRTEL_COD', name: 'Airtel Money', hint: '097, 098, 099', color: 'bg-red-500' },
  { id: 'ORANGE_COD', name: 'Orange Money', hint: '088, 089, 090', color: 'bg-orange-500' },
];

const NETWORK_NAMES: Record<string, string> = {
  VODACOM_MPESA_COD: 'M-Pesa',
  AIRTEL_COD: 'Airtel Money',
  ORANGE_COD: 'Orange Money',
};

// Accepte 0812345678, 243812345678 ou 00243812345678. Renvoie 243 + 9 chiffres, ou null.
const formatRdcPhone = (raw: string): string | null => {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = '243' + digits.slice(1);
  else if (digits.length === 9) digits = '243' + digits;
  return /^243\d{9}$/.test(digits) ? digits : null;
};

const WITHDRAWAL_STATUS: Record<WithdrawalRow['status'], { label: string; className: string }> = {
  pending: { label: "En attente d'envoi", className: 'border-amber-200 text-amber-700 bg-amber-50' },
  processing: { label: 'En cours', className: 'border-blue-200 text-blue-700 bg-blue-50' },
  completed: { label: 'Envoyé', className: 'border-green-200 text-green-700 bg-green-50' },
  failed: { label: 'Refusé', className: 'border-red-200 text-red-700 bg-red-50' },
};

const Wallet = () => {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [wallet, setWallet] = useState<WalletData>({
    available_balance: 0,
    total_earned: 0,
    total_withdrawn: 0,
  });
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [commissionRate, setCommissionRate] = useState(0.05);
  const [minWithdrawal, setMinWithdrawal] = useState(1);
  const [loading, setLoading] = useState(true);

  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');
  const [network, setNetwork] = useState<MobileMoneyNetwork | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [authLoading, user, navigate]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const db = supabase as any;
      const [walletRes, settingsRes, withdrawalsRes, profileRes] = await Promise.all([
        db.from('seller_wallets').select('*').eq('user_id', user.id).maybeSingle(),
        db.from('platform_settings').select('commission_rate, min_withdrawal').eq('id', 1).maybeSingle(),
        db
          .from('withdrawals')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20),
        db.from('profiles').select('phone').eq('user_id', user.id).maybeSingle(),
      ]);

      const w = walletRes.data;
      setWallet({
        available_balance: Number(w?.available_balance ?? 0),
        total_earned: Number(w?.total_earned ?? 0),
        total_withdrawn: Number(w?.total_withdrawn ?? 0),
      });
      if (settingsRes.data) {
        setCommissionRate(Number(settingsRes.data.commission_rate ?? 0.05));
        setMinWithdrawal(Number(settingsRes.data.min_withdrawal ?? 1));
      }
      setWithdrawals((withdrawalsRes.data || []) as WithdrawalRow[]);
      if (profileRes.data?.phone) {
        setPhone((current) => current || profileRes.data.phone);
      }
    } catch (error) {
      console.error('Erreur chargement portefeuille:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de charger votre portefeuille',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const balance = wallet.available_balance;

  const handleWithdraw = async () => {
    if (!user || submitting) return;

    const value = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(value) || value <= 0) {
      toast({ title: 'Montant invalide', description: 'Entrez un montant à retirer.', variant: 'destructive' });
      return;
    }
    if (value < minWithdrawal) {
      toast({
        title: 'Montant trop petit',
        description: `Le retrait minimum est de ${minWithdrawal.toFixed(2)} $.`,
        variant: 'destructive',
      });
      return;
    }
    if (value > balance) {
      toast({ title: 'Solde insuffisant', description: 'Vous ne pouvez pas retirer plus que votre solde.', variant: 'destructive' });
      return;
    }
    if (phone.replace(/\D/g, '').length < 9) {
      toast({ title: 'Numéro invalide', description: 'Entrez votre numéro Mobile Money.', variant: 'destructive' });
      return;
    }
    if (!network) {
      toast({ title: 'Choisissez votre réseau', description: 'Sélectionnez M-Pesa, Airtel Money ou Orange Money.', variant: 'destructive' });
      return;
    }

    // Formatage du numéro pour la RDC : 243 suivi de 9 chiffres.
    const digits = formatRdcPhone(phone);
    if (!digits) {
      toast({ title: 'Numéro invalide', description: 'Entrez un numéro Mobile Money valide (ex : 081 234 5678).', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await (supabase as any).rpc('reserve_withdrawal', {
        p_amount: value,
        p_phone: digits,
        p_correspondent: network,
      });
      if (error) {
        throw new Error(error.message || 'Le retrait n\'a pas pu être enregistré.');
      }
      toast({
        title: 'Demande de retrait envoyée',
        description: `${value.toFixed(2)} $ sera envoyé sur votre compte Mobile Money après vérification par l'équipe.`,
      });
      setAmount('');
      await loadData();
    } catch (error) {
      toast({
        title: 'Retrait impossible',
        description: error instanceof Error ? error.message : 'Le retrait n\'a pas pu être envoyé.',
        variant: 'destructive',
      });
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-black font-display flex items-center gap-3">
                <WalletIcon className="h-8 w-8 text-primary" />
                Mon Portefeuille
              </h1>
              <p className="text-muted-foreground mt-1">
                Vos gains de vente et vos retraits Mobile Money.
              </p>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={loadData}
              disabled={loading}
              aria-label="Actualiser"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>

          {/* Solde */}
          <Card className="bg-primary text-primary-foreground overflow-hidden relative rounded-3xl border-none shadow-xl">
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <WalletIcon size={120} />
            </div>
            <CardContent className="p-8 space-y-2 relative z-10">
              <p className="text-primary-foreground/80 font-medium uppercase tracking-wider text-sm">
                Solde disponible
              </p>
              <h2 className="text-5xl font-black font-display">$ {balance.toFixed(2)}</h2>
              <p className="text-primary-foreground/80 text-sm">
                Commission plateforme : {(commissionRate * 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} % par vente.
                Retrait minimum : {minWithdrawal.toFixed(2)} $.
              </p>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-4">
            <Card className="rounded-2xl">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 bg-green-500/10 rounded-xl">
                  <TrendingUp className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total gagné</p>
                  <p className="text-lg font-bold text-green-600">+${wallet.total_earned.toFixed(2)}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="rounded-2xl">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 bg-red-500/10 rounded-xl">
                  <ArrowUpRight className="h-5 w-5 text-red-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total retiré</p>
                  <p className="text-lg font-bold text-red-600">-${wallet.total_withdrawn.toFixed(2)}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Demande de retrait */}
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl">
                <Smartphone className="h-5 w-5 text-primary" />
                Retirer mon argent
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="withdraw-amount" className="font-bold">Montant (USD)</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-muted-foreground">$</span>
                    <Input
                      id="withdraw-amount"
                      type="number"
                      inputMode="decimal"
                      min={minWithdrawal}
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="pl-8 rounded-xl"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl font-bold"
                    disabled={balance <= 0}
                    onClick={() => setAmount(balance.toFixed(2))}
                  >
                    Tout retirer
                  </Button>
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="withdraw-phone" className="font-bold">Numéro Mobile Money</Label>
                <Input
                  id="withdraw-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="081 234 5678"
                  className="rounded-xl"
                />
              </div>

              <div className="grid gap-2">
                <Label className="font-bold">Réseau Mobile Money</Label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {NETWORKS.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setNetwork(n.id)}
                      className={`p-3 rounded-xl border-2 text-left transition-all ${
                        network === n.id
                          ? 'border-primary bg-primary/5'
                          : 'border-border hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`h-3 w-3 rounded-full ${n.color}`} />
                        <span className="font-bold text-sm">{n.name}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{n.hint}</p>
                    </button>
                  ))}
                </div>
              </div>

              <Button
                onClick={handleWithdraw}
                disabled={submitting || balance <= 0}
                className="w-full gradient-primary h-12 rounded-xl font-bold text-lg"
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Envoi en cours...
                  </>
                ) : (
                  `Demander le retrait${amount ? ` de ${Number(amount || 0).toFixed(2)} $` : ''}`
                )}
              </Button>

              <p className="text-xs text-muted-foreground flex items-start gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                L'argent est envoyé sur votre compte Mobile Money par l'équipe GOMACASCADE après
                vérification. Le montant est retiré de votre solde dès la demande. Si le retrait est
                refusé, le montant revient sur votre solde.
              </p>
              {balance <= 0 && (
                <p className="text-xs text-muted-foreground">
                  Vos gains apparaissent ici quand un acheteur confirme la réception d'un produit.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Historique des retraits */}
          <div className="space-y-3">
            <h3 className="text-xl font-bold flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Mes retraits
            </h3>
            {loading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : withdrawals.length === 0 ? (
              <Card className="rounded-2xl border-dashed">
                <CardContent className="p-6 text-center text-muted-foreground">
                  Aucun retrait pour le moment.
                </CardContent>
              </Card>
            ) : (
              withdrawals.map((w) => {
                const st = WITHDRAWAL_STATUS[w.status];
                return (
                  <Card key={w.id} className="rounded-2xl">
                    <CardContent className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold">
                          {Number(w.amount).toFixed(2)} $ · {NETWORK_NAMES[w.correspondent] || w.correspondent}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {w.phone} ·{' '}
                          {new Date(w.created_at).toLocaleDateString('fr-FR', {
                            day: '2-digit',
                            month: 'long',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        {w.status === 'failed' && w.failure_reason && (
                          <p className="text-xs text-red-600 mt-1">{w.failure_reason}</p>
                        )}
                      </div>
                      <Badge variant="outline" className={`flex-shrink-0 gap-1 ${st.className}`}>
                        {w.status === 'completed' && <CheckCircle2 className="h-3 w-3" />}
                        {w.status === 'failed' && <XCircle className="h-3 w-3" />}
                        {(w.status === 'pending' || w.status === 'processing') && <Clock className="h-3 w-3" />}
                        {st.label}
                      </Badge>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Wallet;
