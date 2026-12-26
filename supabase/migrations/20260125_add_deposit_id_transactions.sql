-- Lien entre une transaction et le paiement PawaPay (depositId)
ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS deposit_id TEXT UNIQUE;

CREATE INDEX IF NOT EXISTS idx_transactions_deposit_id
    ON public.transactions (deposit_id);
