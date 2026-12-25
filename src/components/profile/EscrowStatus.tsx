import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import type { Transaction } from '@/types/database';
import { Shield, Loader2 } from 'lucide-react';

interface EscrowStatusProps {
  userId: string;
}

export const EscrowStatus = ({ userId }: EscrowStatusProps) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEscrow = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
        .in('escrow_status', ['waiting', 'held'])
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Erreur chargement séquestre:', error);
      } else {
        setTransactions((data || []) as Transaction[]);
      }
      setLoading(false);
    };

    fetchEscrow();
  }, [userId]);

  if (loading) {
    return (
      <div className="flex justify-center py-6">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <Card className="bg-muted/30 border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-8 text-center">
          <Shield className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
          <p className="text-muted-foreground">Aucune transaction sécurisée en cours.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <h3 className="font-semibold flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" /> Séquestre en cours ({transactions.length})
        </h3>
        {transactions.map((t) => (
          <Link
            key={t.id}
            to="/transactions"
            className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
          >
            <div>
              <p className="font-medium">${Number(t.amount).toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(t.created_at).toLocaleDateString('fr-FR')}
              </p>
            </div>
            <Badge variant="outline">
              {t.escrow_status === 'held' ? 'Fonds bloqués' : 'En attente de paiement'}
            </Badge>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
};
