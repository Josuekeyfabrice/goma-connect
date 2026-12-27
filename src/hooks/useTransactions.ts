import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Transaction } from '@/types/database';

export type { Transaction };

type TransactionUpdate = {
  status?: Transaction['status'];
  escrow_status?: Transaction['escrow_status'];
  dispute_reason?: string;
};

export const useTransactions = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateTransaction = useCallback(
    async (transactionId: string, updates: TransactionUpdate): Promise<boolean> => {
      setLoading(true);
      setError(null);

      const { error: updateError } = await (supabase as any)
        .from('transactions')
        .update(updates)
        .eq('id', transactionId);

      setLoading(false);

      if (updateError) {
        setError(updateError.message);
        console.error('Erreur transaction:', updateError);
        return false;
      }
      return true;
    },
    []
  );

  const createTransaction = useCallback(
    async (
      buyerId: string,
      sellerId: string,
      productId: string,
      amount: number,
      paymentMethod: string = 'Mobile Money'
    ): Promise<Transaction | null> => {
      setLoading(true);
      setError(null);

      const { data, error: insertError } = await supabase
        .from('transactions')
        .insert({
          buyer_id: buyerId,
          seller_id: sellerId,
          product_id: productId,
          amount,
          payment_method: paymentMethod,
          status: 'pending',
          escrow_status: 'waiting',
        })
        .select()
        .single();

      setLoading(false);

      if (insertError) {
        setError(insertError.message);
        console.error('Erreur création transaction:', insertError);
        return null;
      }

      return data as Transaction;
    },
    []
  );

  // L'acheteur confirme que le paiement a été fait : les fonds passent en séquestre.
  const confirmPayment = useCallback(
    (transactionId: string) =>
      updateTransaction(transactionId, { status: 'paid', escrow_status: 'held' }),
    [updateTransaction]
  );

  // Le vendeur indique que le produit a été livré.
  const markDelivered = useCallback(
    (transactionId: string) =>
      updateTransaction(transactionId, { status: 'delivered' }),
    [updateTransaction]
  );

  // L'acheteur confirme la réception : le séquestre est libéré.
  const confirmDelivery = useCallback(
    (transactionId: string) =>
      updateTransaction(transactionId, { status: 'completed', escrow_status: 'released' }),
    [updateTransaction]
  );

  const cancelTransaction = useCallback(
    (transactionId: string) =>
      updateTransaction(transactionId, { status: 'cancelled', escrow_status: 'refunded' }),
    [updateTransaction]
  );

  const disputeTransaction = useCallback(
    (transactionId: string, reason: string) =>
      updateTransaction(transactionId, { status: 'disputed', dispute_reason: reason.slice(0, 500) }),
    [updateTransaction]
  );

  return {
    loading,
    error,
    createTransaction,
    confirmPayment,
    markDelivered,
    confirmDelivery,
    cancelTransaction,
    disputeTransaction,
  };
};
