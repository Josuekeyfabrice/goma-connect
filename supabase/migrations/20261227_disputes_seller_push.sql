-- Litiges : enregistrer la raison donnée par l'utilisateur
alter table public.transactions
  add column if not exists dispute_reason text;

-- Notification push au vendeur quand l'admin approuve ou refuse son compte
create or replace function public.send_seller_status_push()
returns trigger
language plpgsql
security definer
set search_path = public, net, vault, extensions
as $$
declare
  v_secret text;
begin
  if new.seller_status is not distinct from old.seller_status then
    return new;
  end if;
  if new.seller_status not in ('approved', 'rejected') then
    return new;
  end if;

  select decrypted_secret into v_secret
    from vault.decrypted_secrets
    where name = 'push_webhook_secret'
    limit 1;
  if v_secret is null or v_secret = '' then
    return new;
  end if;

  perform net.http_post(
    url := 'https://gokvroabolkdjtbczicd.supabase.co/functions/v1/push-notify',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-secret', v_secret
    ),
    body := jsonb_build_object(
      'type', 'seller_status',
      'record', jsonb_build_object(
        'receiver_id', new.user_id,
        'seller_status', new.seller_status
      )
    ),
    timeout_milliseconds := 5000
  );

  return new;
end;
$$;

drop trigger if exists on_seller_status_push on public.profiles;
create trigger on_seller_status_push
  after update of seller_status on public.profiles
  for each row execute function public.send_seller_status_push();
