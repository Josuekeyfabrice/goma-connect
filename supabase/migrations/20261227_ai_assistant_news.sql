-- Assistant IA (Cascade) : table des actualités de la plateforme + limite d'appels.
-- L'IA lit ces actualités à chaque réponse et les annonce à l'ouverture de l'application.

create table if not exists public.platform_news (
  id uuid primary key default gen_random_uuid(),
  emoji text not null default '✨',
  title text not null,
  body text not null,
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.platform_news enable row level security;

drop policy if exists "Lecture publique des actualités publiées" on public.platform_news;
create policy "Lecture publique des actualités publiées"
  on public.platform_news
  for select
  using (is_published = true and published_at <= now());

drop policy if exists "Admins gèrent les actualités" on public.platform_news;
create policy "Admins gèrent les actualités"
  on public.platform_news
  for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Compteur d'appels à l'assistant (uniquement accessible par le serveur).
create table if not exists public.ai_rate_limit (
  id bigserial primary key,
  ip text not null,
  created_at timestamptz not null default now()
);

create index if not exists ai_rate_limit_ip_created_idx
  on public.ai_rate_limit (ip, created_at desc);

alter table public.ai_rate_limit enable row level security;

-- Actualités de départ (seulement si la table est vide).
insert into public.platform_news (emoji, title, body, published_at)
select v.emoji, v.title, v.body, v.published_at
from (values
  ('🤖', 'Nouveau : Cascade, l''assistant IA de GOMACASCADE', 'Posez vos questions à tout moment : achat, vente, paiement Mobile Money, retraits, litiges ou sécurité. Cascade répond et vous guide pas à pas.', now() - interval '1 hour'),
  ('📲', 'Paiement Mobile Money sécurisé', 'Payez vos achats avec M-Pesa, Airtel Money ou Orange Money. Votre argent est gardé en séquestre jusqu''à ce que vous confirmiez la réception.', now() - interval '2 hours'),
  ('⚖️', 'Ouvrir un litige est plus simple', 'En cas de problème avec une commande, indiquez la raison du litige depuis « Mes transactions ». L''équipe GOMACASCADE voit votre explication et vous aide.', now() - interval '3 hours'),
  ('🔔', 'Notification pour les vendeurs', 'Quand votre compte vendeur est approuvé ou refusé, vous recevez une notification. Activez les notifications pour ne rien manquer.', now() - interval '4 hours'),
  ('💬', 'Support WhatsApp', 'Une question ? Écrivez au +243 893 645 600 sur WhatsApp. L''équipe vous répond.', now() - interval '5 hours')
) as v(emoji, title, body, published_at)
where not exists (select 1 from public.platform_news);
