-- Commission de la plateforme, portefeuille vendeur et retraits Mobile Money
-- GOMACASCADE — prêt pour la clé PawaPay de production.

-- 1. Réglages de la plateforme (taux de commission, retrait minimum)
CREATE TABLE IF NOT EXISTS public.platform_settings (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    commission_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.05
        CHECK (commission_rate >= 0 AND commission_rate < 1),
    min_withdrawal NUMERIC(10, 2) NOT NULL DEFAULT 1.00
        CHECK (min_withdrawal > 0),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

INSERT INTO public.platform_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Settings are readable by logged users" ON public.platform_settings;
CREATE POLICY "Settings are readable by logged users" ON public.platform_settings
    FOR SELECT TO authenticated USING (true);

-- Aucune policy d'écriture : seul le serveur (service_role / SQL) peut modifier.

-- 2. Colonnes de commission sur les transactions
ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS platform_fee NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS seller_amount NUMERIC(10, 2);

UPDATE public.transactions
SET seller_amount = amount - platform_fee
WHERE status = 'completed' AND seller_amount IS NULL;

-- 3. Portefeuille vendeur (un seul portefeuille par utilisateur)
CREATE TABLE IF NOT EXISTS public.seller_wallets (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    available_balance NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (available_balance >= 0),
    total_earned NUMERIC(12, 2) NOT NULL DEFAULT 0,
    total_withdrawn NUMERIC(12, 2) NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.seller_wallets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own wallet" ON public.seller_wallets;
CREATE POLICY "Users can view own wallet" ON public.seller_wallets
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Aucune policy d'écriture : les soldes bougent uniquement par les triggers
-- et les fonctions serveur (security definer).

-- 4. Demandes de retrait (payout PawaPay)
CREATE TABLE IF NOT EXISTS public.withdrawals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    payout_id UUID NOT NULL UNIQUE,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    phone TEXT NOT NULL,
    correspondent TEXT NOT NULL
        CHECK (correspondent IN ('VODACOM_MPESA_COD', 'AIRTEL_COD', 'ORANGE_COD')),
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    failure_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_withdrawals_user
    ON public.withdrawals (user_id, created_at DESC);

ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own withdrawals" ON public.withdrawals;
CREATE POLICY "Users can view own withdrawals" ON public.withdrawals
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Aucune policy d'écriture : les retraits passent par reserve_withdrawal.

DROP TRIGGER IF EXISTS set_updated_at_withdrawals ON public.withdrawals;
CREATE TRIGGER set_updated_at_withdrawals
    BEFORE UPDATE ON public.withdrawals
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- 5. Garde des transitions de transaction (empêche un faux paiement)
-- Un utilisateur connecté ne peut pas se déclarer "payé" lui-même.
CREATE OR REPLACE FUNCTION public.guard_transaction_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
BEGIN
    IF v_uid IS NULL THEN
        -- Appel serveur (callback PawaPay, service_role) : autorisé.
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'pending' OR NEW.escrow_status <> 'waiting' THEN
            RAISE EXCEPTION 'Une transaction doit commencer en attente de paiement';
        END IF;
        RETURN NEW;
    END IF;

    -- Le statut "payé" vient uniquement du serveur après confirmation PawaPay.
    IF NEW.status = 'paid' AND OLD.status <> 'paid' THEN
        RAISE EXCEPTION 'Le paiement est confirmé par la plateforme uniquement';
    END IF;
    IF NEW.escrow_status = 'held' AND OLD.escrow_status <> 'held' THEN
        RAISE EXCEPTION 'Le séquestre est activé par la plateforme uniquement';
    END IF;

    -- Le vendeur marque la livraison.
    IF NEW.status = 'delivered' AND OLD.status = 'paid' AND v_uid <> OLD.seller_id THEN
        RAISE EXCEPTION 'Seul le vendeur peut marquer la commande comme livrée';
    END IF;

    -- Seul l'acheteur confirme la réception et libère l'argent.
    IF NEW.escrow_status = 'released' AND OLD.escrow_status <> 'released' THEN
        IF v_uid <> OLD.buyer_id OR NEW.status <> 'completed' THEN
            RAISE EXCEPTION 'Seul l''acheteur peut confirmer la réception';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS a_guard_transaction_status ON public.transactions;
CREATE TRIGGER a_guard_transaction_status
    BEFORE INSERT OR UPDATE ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_transaction_status();

-- 6. Calcul de la commission quand l'acheteur confirme la réception
CREATE OR REPLACE FUNCTION public.apply_platform_commission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_rate NUMERIC;
BEGIN
    IF NEW.status = 'completed'
       AND NEW.escrow_status = 'released'
       AND OLD.escrow_status = 'held' THEN
        SELECT commission_rate INTO v_rate FROM public.platform_settings WHERE id = 1;
        v_rate := COALESCE(v_rate, 0.05);
        NEW.platform_fee := ROUND(NEW.amount * v_rate, 2);
        NEW.seller_amount := NEW.amount - NEW.platform_fee;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS b_apply_platform_commission ON public.transactions;
CREATE TRIGGER b_apply_platform_commission
    BEFORE UPDATE ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.apply_platform_commission();

-- 7. Crédit du portefeuille vendeur à la libération du séquestre
CREATE OR REPLACE FUNCTION public.credit_seller_wallet()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_net NUMERIC;
BEGIN
    IF NEW.status = 'completed'
       AND NEW.escrow_status = 'released'
       AND OLD.escrow_status = 'held' THEN
        v_net := COALESCE(NEW.seller_amount, NEW.amount - COALESCE(NEW.platform_fee, 0));

        INSERT INTO public.seller_wallets (user_id, available_balance, total_earned, updated_at)
        VALUES (NEW.seller_id, v_net, v_net, now())
        ON CONFLICT (user_id) DO UPDATE
            SET available_balance = public.seller_wallets.available_balance + EXCLUDED.available_balance,
                total_earned = public.seller_wallets.total_earned + EXCLUDED.total_earned,
                updated_at = now();
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS c_credit_seller_wallet ON public.transactions;
CREATE TRIGGER c_credit_seller_wallet
    AFTER UPDATE ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.credit_seller_wallet();

-- 8. Réserver un retrait (appelée par l'utilisateur connecté via la fonction pawapay-payout)
CREATE OR REPLACE FUNCTION public.reserve_withdrawal(
    p_amount NUMERIC,
    p_phone TEXT,
    p_correspondent TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_amount NUMERIC;
    v_min NUMERIC;
    v_balance NUMERIC;
    v_payout_id UUID := gen_random_uuid();
    v_id UUID;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Non autorisé';
    END IF;

    v_amount := ROUND(p_amount, 2);
    IF p_amount IS NULL OR v_amount IS NULL OR v_amount <= 0 THEN
        RAISE EXCEPTION 'Montant invalide';
    END IF;

    IF p_phone IS NULL OR p_phone !~ '^243[0-9]{9}$' THEN
        RAISE EXCEPTION 'Numéro de téléphone invalide';
    END IF;

    IF p_correspondent NOT IN ('VODACOM_MPESA_COD', 'AIRTEL_COD', 'ORANGE_COD') THEN
        RAISE EXCEPTION 'Réseau Mobile Money invalide';
    END IF;

    SELECT min_withdrawal INTO v_min FROM public.platform_settings WHERE id = 1;
    v_min := COALESCE(v_min, 1.00);
    IF v_amount < v_min THEN
        RAISE EXCEPTION 'Montant minimum de retrait : % USD', v_min;
    END IF;

    INSERT INTO public.seller_wallets (user_id) VALUES (v_uid)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT available_balance INTO v_balance
    FROM public.seller_wallets
    WHERE user_id = v_uid
    FOR UPDATE;

    IF v_balance < v_amount THEN
        RAISE EXCEPTION 'Solde insuffisant';
    END IF;

    UPDATE public.seller_wallets
    SET available_balance = available_balance - v_amount, updated_at = now()
    WHERE user_id = v_uid;

    INSERT INTO public.withdrawals (user_id, payout_id, amount, phone, correspondent, status)
    VALUES (v_uid, v_payout_id, v_amount, p_phone, p_correspondent, 'pending')
    RETURNING id INTO v_id;

    RETURN jsonb_build_object(
        'id', v_id,
        'payoutId', v_payout_id,
        'amount', v_amount,
        'correspondent', p_correspondent
    );
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_withdrawal(NUMERIC, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reserve_withdrawal(NUMERIC, TEXT, TEXT) TO authenticated;

-- 9. Clôturer un retrait réussi (serveur uniquement)
CREATE OR REPLACE FUNCTION public.complete_withdrawal(p_payout_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_w public.withdrawals%ROWTYPE;
BEGIN
    SELECT * INTO v_w FROM public.withdrawals WHERE payout_id = p_payout_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN false;
    END IF;
    IF v_w.status = 'completed' THEN
        RETURN false;
    END IF;
    -- Un retrait déjà remboursé (failed) ne peut pas être re-marqué terminé.
    IF v_w.status = 'failed' THEN
        RETURN false;
    END IF;

    UPDATE public.withdrawals
    SET status = 'completed', failure_reason = NULL, updated_at = now()
    WHERE id = v_w.id;

    UPDATE public.seller_wallets
    SET total_withdrawn = total_withdrawn + v_w.amount, updated_at = now()
    WHERE user_id = v_w.user_id;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_withdrawal(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_withdrawal(UUID) TO service_role;

-- 10. Marquer un retrait échoué et rembourser le solde (serveur uniquement)
CREATE OR REPLACE FUNCTION public.fail_withdrawal(p_payout_id UUID, p_reason TEXT DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_w public.withdrawals%ROWTYPE;
BEGIN
    SELECT * INTO v_w FROM public.withdrawals WHERE payout_id = p_payout_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN false;
    END IF;
    IF v_w.status = 'completed' OR v_w.status = 'failed' THEN
        RETURN false;
    END IF;

    UPDATE public.withdrawals
    SET status = 'failed',
        failure_reason = LEFT(COALESCE(p_reason, 'Paiement échoué'), 500),
        updated_at = now()
    WHERE id = v_w.id;

    -- L'argent réservé retourne dans le solde du vendeur.
    UPDATE public.seller_wallets
    SET available_balance = available_balance + v_w.amount, updated_at = now()
    WHERE user_id = v_w.user_id;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.fail_withdrawal(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_withdrawal(UUID, TEXT) TO service_role;

NOTIFY pgrst, 'reload schema';
