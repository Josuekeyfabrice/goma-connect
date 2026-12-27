-- Accès administrateur en lecture aux finances de la plateforme :
-- commissions (transactions), portefeuilles vendeurs et retraits.
-- L'accès reste protégé par le rôle 'admin' dans user_roles (RLS).

DROP POLICY IF EXISTS "Admins can view all transactions" ON public.transactions;
CREATE POLICY "Admins can view all transactions" ON public.transactions
    FOR SELECT TO authenticated
    USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can view all wallets" ON public.seller_wallets;
CREATE POLICY "Admins can view all wallets" ON public.seller_wallets
    FOR SELECT TO authenticated
    USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can view all withdrawals" ON public.withdrawals;
CREATE POLICY "Admins can view all withdrawals" ON public.withdrawals
    FOR SELECT TO authenticated
    USING (public.has_role(auth.uid(), 'admin'));
