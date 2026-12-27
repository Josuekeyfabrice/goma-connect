-- Validation des vendeurs par un administrateur avant publication de produits

-- 1. Statut vendeur sur le profil
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS seller_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS seller_status_updated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_seller_status_check') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_seller_status_check
      CHECK (seller_status IN ('pending', 'approved', 'rejected'));
  END IF;
END $$;

-- Les vendeurs qui ont déjà des produits restent approuvés (aucune rupture)
UPDATE public.profiles p
SET seller_status = 'approved', seller_status_updated_at = now()
WHERE p.seller_status = 'pending'
  AND EXISTS (SELECT 1 FROM public.products pr WHERE pr.seller_id = p.user_id);

-- Le compte principal de la plateforme devient administrateur pour valider les vendeurs
INSERT INTO public.user_roles (user_id, role)
SELECT user_id, 'admin'::public.app_role
FROM public.profiles
WHERE user_id = '4f549fef-dfe4-491d-9114-fd78ec0cd342'
ON CONFLICT (user_id, role) DO NOTHING;

-- 2. Seul un administrateur peut changer le statut vendeur
CREATE OR REPLACE FUNCTION public.guard_seller_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF TG_OP = 'INSERT' AND NEW.seller_status <> 'pending' THEN
      RAISE EXCEPTION 'Seul un administrateur peut valider un vendeur';
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.seller_status IS DISTINCT FROM OLD.seller_status THEN
      RAISE EXCEPTION 'Seul un administrateur peut changer le statut vendeur';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.seller_status IS DISTINCT FROM OLD.seller_status THEN
    NEW.seller_status_updated_at := now();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS a_guard_seller_status ON public.profiles;
CREATE TRIGGER a_guard_seller_status
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_seller_status();

-- 3. Un administrateur peut modifier tous les profils (valider / refuser)
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles" ON public.profiles
FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 4. Un utilisateur ne peut publier un produit que si son compte vendeur est approuvé
DROP POLICY IF EXISTS "Users can create products" ON public.products;
CREATE POLICY "Users can create products" ON public.products
FOR INSERT
WITH CHECK (
  auth.uid() = seller_id
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid() AND seller_status = 'approved'
  )
);
