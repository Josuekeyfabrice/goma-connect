-- Paiement Mobile Money manuel (GOMACASCADE)
-- Le client envoie l'argent sur un numéro affiché, envoie une capture,
-- puis l'administrateur confirme ou rejette dans /admin (Finances).
-- Le code PawaPay reste en place mais n'est plus utilisé.

-- 1. Numéros Mobile Money à afficher aux clients (gérés par l'admin)
CREATE TABLE IF NOT EXISTS public.payment_numbers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    network TEXT NOT NULL UNIQUE
        CHECK (network IN ('VODACOM_MPESA_COD', 'AIRTEL_COD', 'ORANGE_COD')),
    phone TEXT NOT NULL,
    account_name TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_numbers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Payment numbers readable by logged users" ON public.payment_numbers;
CREATE POLICY "Payment numbers readable by logged users" ON public.payment_numbers
    FOR SELECT TO authenticated USING (true);

-- Aucune policy d'écriture : seul l'admin passe par les fonctions ci-dessous.

-- 2. Colonnes de preuve de paiement sur les transactions
ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS payment_proof_url TEXT,
    ADD COLUMN IF NOT EXISTS payment_reference TEXT,
    ADD COLUMN IF NOT EXISTS payment_network TEXT,
    ADD COLUMN IF NOT EXISTS payment_submitted_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS payment_confirmed_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS payment_rejection_reason TEXT;

-- 3. Autoriser l'admin à confirmer un paiement (le garde-fou reste actif pour les autres)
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
        RETURN NEW;
    END IF;

    IF public.has_role(v_uid, 'admin') THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'pending' OR NEW.escrow_status <> 'waiting' THEN
            RAISE EXCEPTION 'Une transaction doit commencer en attente de paiement';
        END IF;
        RETURN NEW;
    END IF;

    IF NEW.status = 'paid' AND OLD.status <> 'paid' THEN
        RAISE EXCEPTION 'Le paiement est confirmé par la plateforme uniquement';
    END IF;
    IF NEW.escrow_status = 'held' AND OLD.escrow_status <> 'held' THEN
        RAISE EXCEPTION 'Le séquestre est activé par la plateforme uniquement';
    END IF;

    IF NEW.status = 'delivered' AND OLD.status = 'paid' AND v_uid <> OLD.seller_id THEN
        RAISE EXCEPTION 'Seul le vendeur peut marquer la commande comme livrée';
    END IF;

    IF NEW.escrow_status = 'released' AND OLD.escrow_status <> 'released' THEN
        IF v_uid <> OLD.buyer_id OR NEW.status <> 'completed' THEN
            RAISE EXCEPTION 'Seul l''acheteur peut confirmer la réception';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- 4. L'acheteur envoie sa preuve de paiement
CREATE OR REPLACE FUNCTION public.submit_payment_proof(
    p_transaction_id UUID,
    p_proof_url TEXT,
    p_reference TEXT,
    p_network TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_tx public.transactions%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Non autorisé';
    END IF;

    SELECT * INTO v_tx FROM public.transactions WHERE id = p_transaction_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transaction introuvable';
    END IF;
    IF v_tx.buyer_id <> v_uid THEN
        RAISE EXCEPTION 'Seul l''acheteur peut envoyer la preuve';
    END IF;
    IF v_tx.status <> 'pending' THEN
        RAISE EXCEPTION 'Cette transaction n''est plus en attente de paiement';
    END IF;
    IF p_proof_url IS NULL OR length(trim(p_proof_url)) < 5 THEN
        RAISE EXCEPTION 'La capture de paiement est obligatoire';
    END IF;
    -- La capture doit être dans le dossier du client connecté.
    IF LEFT(trim(p_proof_url), length(v_uid::text) + 1) <> v_uid::text || '/' THEN
        RAISE EXCEPTION 'Capture de paiement invalide';
    END IF;
    IF p_reference IS NULL OR length(trim(p_reference)) < 3 THEN
        RAISE EXCEPTION 'Le numéro de la transaction Mobile Money est obligatoire';
    END IF;
    IF p_network NOT IN ('VODACOM_MPESA_COD', 'AIRTEL_COD', 'ORANGE_COD') THEN
        RAISE EXCEPTION 'Réseau Mobile Money invalide';
    END IF;

    UPDATE public.transactions
    SET payment_proof_url = trim(p_proof_url),
        payment_reference = LEFT(trim(p_reference), 100),
        payment_network = p_network,
        payment_submitted_at = now(),
        payment_rejection_reason = NULL
    WHERE id = p_transaction_id;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_payment_proof(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_payment_proof(UUID, TEXT, TEXT, TEXT) TO authenticated;

-- 5. L'admin confirme le paiement (vérifié sur son téléphone) : fonds en séquestre
CREATE OR REPLACE FUNCTION public.admin_confirm_payment(p_transaction_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_tx public.transactions%ROWTYPE;
BEGIN
    IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN
        RAISE EXCEPTION 'Non autorisé';
    END IF;

    SELECT * INTO v_tx FROM public.transactions WHERE id = p_transaction_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transaction introuvable';
    END IF;
    IF v_tx.status <> 'pending' THEN
        RAISE EXCEPTION 'Cette transaction n''est plus en attente de paiement';
    END IF;
    IF v_tx.payment_submitted_at IS NULL OR v_tx.payment_proof_url IS NULL THEN
        RAISE EXCEPTION 'Aucune preuve de paiement à confirmer';
    END IF;

    UPDATE public.transactions
    SET status = 'paid',
        escrow_status = 'held',
        payment_confirmed_at = now(),
        payment_rejection_reason = NULL
    WHERE id = p_transaction_id;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_confirm_payment(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_confirm_payment(UUID) TO authenticated;

-- 6. L'admin rejette la preuve : le client peut en envoyer une autre
CREATE OR REPLACE FUNCTION public.admin_reject_payment(p_transaction_id UUID, p_reason TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_tx public.transactions%ROWTYPE;
BEGIN
    IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN
        RAISE EXCEPTION 'Non autorisé';
    END IF;

    SELECT * INTO v_tx FROM public.transactions WHERE id = p_transaction_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transaction introuvable';
    END IF;
    IF v_tx.status <> 'pending' THEN
        RAISE EXCEPTION 'Cette transaction n''est plus en attente de paiement';
    END IF;

    UPDATE public.transactions
    SET payment_rejection_reason = LEFT(COALESCE(NULLIF(trim(p_reason), ''), 'Paiement non reçu'), 500),
        payment_proof_url = NULL,
        payment_reference = NULL,
        payment_network = NULL,
        payment_submitted_at = NULL
    WHERE id = p_transaction_id;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reject_payment(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reject_payment(UUID, TEXT) TO authenticated;

-- 7. Numéros Mobile Money : l'admin les enregistre dans Finances
CREATE OR REPLACE FUNCTION public.admin_set_payment_number(
    p_network TEXT,
    p_phone TEXT,
    p_account_name TEXT,
    p_is_active BOOLEAN DEFAULT true
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
BEGIN
    IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN
        RAISE EXCEPTION 'Non autorisé';
    END IF;
    IF p_network NOT IN ('VODACOM_MPESA_COD', 'AIRTEL_COD', 'ORANGE_COD') THEN
        RAISE EXCEPTION 'Réseau Mobile Money invalide';
    END IF;
    IF p_phone IS NULL OR length(trim(p_phone)) < 6 THEN
        RAISE EXCEPTION 'Numéro invalide';
    END IF;
    IF p_account_name IS NULL OR length(trim(p_account_name)) < 2 THEN
        RAISE EXCEPTION 'Nom du compte obligatoire';
    END IF;

    INSERT INTO public.payment_numbers (network, phone, account_name, is_active, updated_at)
    VALUES (p_network, trim(p_phone), trim(p_account_name), COALESCE(p_is_active, true), now())
    ON CONFLICT (network) DO UPDATE
        SET phone = EXCLUDED.phone,
            account_name = EXCLUDED.account_name,
            is_active = EXCLUDED.is_active,
            updated_at = now();

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_payment_number(TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_payment_number(TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;

-- 8. Retraits manuels : l'admin marque un retrait comme payé ou le rejette
CREATE OR REPLACE FUNCTION public.admin_mark_withdrawal_paid(p_withdrawal_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_w public.withdrawals%ROWTYPE;
BEGIN
    IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN
        RAISE EXCEPTION 'Non autorisé';
    END IF;

    SELECT * INTO v_w FROM public.withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Retrait introuvable';
    END IF;
    IF v_w.status NOT IN ('pending', 'processing') THEN
        RAISE EXCEPTION 'Ce retrait est déjà traité';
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

REVOKE ALL ON FUNCTION public.admin_mark_withdrawal_paid(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_mark_withdrawal_paid(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_reject_withdrawal(p_withdrawal_id UUID, p_reason TEXT DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_w public.withdrawals%ROWTYPE;
BEGIN
    IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN
        RAISE EXCEPTION 'Non autorisé';
    END IF;

    SELECT * INTO v_w FROM public.withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Retrait introuvable';
    END IF;
    IF v_w.status NOT IN ('pending', 'processing') THEN
        RAISE EXCEPTION 'Ce retrait est déjà traité';
    END IF;

    UPDATE public.withdrawals
    SET status = 'failed',
        failure_reason = LEFT(COALESCE(NULLIF(trim(p_reason), ''), 'Retrait refusé'), 500),
        updated_at = now()
    WHERE id = v_w.id;

    UPDATE public.seller_wallets
    SET available_balance = available_balance + v_w.amount, updated_at = now()
    WHERE user_id = v_w.user_id;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reject_withdrawal(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reject_withdrawal(UUID, TEXT) TO authenticated;

-- 9. Stockage privé pour les captures de paiement
INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-proofs', 'payment-proofs', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Payment proofs upload by owner" ON storage.objects;
CREATE POLICY "Payment proofs upload by owner" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'payment-proofs'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "Payment proofs read by owner or admin" ON storage.objects;
CREATE POLICY "Payment proofs read by owner or admin" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'payment-proofs'
        AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR public.has_role(auth.uid(), 'admin')
        )
    );

NOTIFY pgrst, 'reload schema';
