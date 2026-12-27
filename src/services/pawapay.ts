/**
 * Service PawaPay pour GOMACASCADE
 * Gère les paiements Mobile Money et les retraits vendeurs.
 *
 * Le jeton secret PawaPay ne doit JAMAIS être dans le code du navigateur.
 * Les appels passent par les fonctions serveur Supabase :
 * - `pawapay`        (supabase/functions/pawapay)        : dépôts clients
 * - `pawapay-payout` (supabase/functions/pawapay-payout) : retraits vendeurs
 * Le jeton est lu côté serveur dans la variable d'environnement PAWAPAY_TOKEN.
 */
import { supabase } from '@/integrations/supabase/client';

/** Réseaux Mobile Money acceptés en RDC (codes PawaPay) */
export type MobileMoneyNetwork = 'VODACOM_MPESA_COD' | 'AIRTEL_COD' | 'ORANGE_COD';

export interface PaymentResponse {
  status: string;
  depositId: string;
  redirectUrl?: string;
}

export interface WithdrawalResponse {
  status: string;
  payoutId: string;
  amount: number;
  message?: string;
}

export const pawapayService = {
  /**
   * Initie un paiement Mobile Money via la fonction serveur.
   */
  initiatePayment: async (
    amount: number,
    phoneNumber: string,
    description: string,
    transactionId?: string,
    correspondent?: MobileMoneyNetwork
  ): Promise<PaymentResponse> => {
    const { data, error } = await supabase.functions.invoke('pawapay', {
      body: { action: 'initiate', amount, phoneNumber, description, transactionId, correspondent },
    });

    if (error) {
      throw new Error((data && data.error) || error.message || 'Paiement indisponible');
    }
    if (!data || data.error) {
      throw new Error((data && data.error) || 'Paiement indisponible');
    }

    return data as PaymentResponse;
  },

  /**
   * Vérifie le statut d'un paiement via la fonction serveur.
   */
  checkStatus: async (depositId: string): Promise<{ status: string }> => {
    const { data, error } = await supabase.functions.invoke('pawapay', {
      body: { action: 'status', depositId },
    });

    if (error) {
      throw new Error((data && data.error) || error.message || 'Statut indisponible');
    }
    if (!data || data.error) {
      throw new Error((data && data.error) || 'Statut indisponible');
    }

    return data as { status: string };
  },

  /**
   * Demande un retrait Mobile Money pour un vendeur.
   * Le montant est d'abord réservé sur le solde côté serveur.
   */
  requestWithdrawal: async (
    amount: number,
    phoneNumber: string,
    correspondent?: MobileMoneyNetwork
  ): Promise<WithdrawalResponse> => {
    const { data, error } = await supabase.functions.invoke('pawapay-payout', {
      body: { action: 'withdraw', amount, phoneNumber, correspondent },
    });

    if (error) {
      throw new Error((data && data.error) || error.message || 'Retrait indisponible');
    }
    if (!data || data.error) {
      throw new Error((data && data.error) || 'Retrait indisponible');
    }

    return data as WithdrawalResponse;
  },

  /**
   * Vérifie le statut d'un retrait via la fonction serveur.
   */
  checkWithdrawalStatus: async (payoutId: string): Promise<{ status: string }> => {
    const { data, error } = await supabase.functions.invoke('pawapay-payout', {
      body: { action: 'status', payoutId },
    });

    if (error) {
      throw new Error((data && data.error) || error.message || 'Statut indisponible');
    }
    if (!data || data.error) {
      throw new Error((data && data.error) || 'Statut indisponible');
    }

    return data as { status: string };
  },
};
