-- Notifications push (application fermée) pour GOMACASCADE
-- 1. Table des abonnements push (un appareil = une ligne)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_own" on public.push_subscriptions;
create policy "push_subscriptions_own"
  on public.push_subscriptions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Envoi HTTP depuis la base vers la fonction push-notify
create extension if not exists pg_net;

-- 3. Déclencheur pour les nouveaux messages et les appels entrants
create or replace function public.send_push_notification()
returns trigger
language plpgsql
security definer
set search_path = public, net, vault, extensions
as $$
declare
  v_secret text;
  v_payload jsonb;
begin
  select decrypted_secret into v_secret
    from vault.decrypted_secrets
    where name = 'push_webhook_secret'
    limit 1;
  if v_secret is null or v_secret = '' then
    return new;
  end if;

  if tg_table_name = 'messages' then
    v_payload := jsonb_build_object(
      'type', 'message',
      'record', jsonb_build_object(
        'id', new.id,
        'sender_id', new.sender_id,
        'receiver_id', new.receiver_id,
        'content', new.content
      )
    );
  elsif tg_table_name = 'calls' then
    if new.status is distinct from 'pending' then
      return new;
    end if;
    v_payload := jsonb_build_object(
      'type', 'call',
      'record', jsonb_build_object(
        'id', new.id,
        'caller_id', new.caller_id,
        'receiver_id', new.receiver_id,
        'status', new.status,
        'call_type', new.call_type
      )
    );
  else
    return new;
  end if;

  perform net.http_post(
    url := 'https://gokvroabolkdjtbczicd.supabase.co/functions/v1/push-notify',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-secret', v_secret
    ),
    body := v_payload,
    timeout_milliseconds := 5000
  );

  return new;
end;
$$;

drop trigger if exists on_message_push on public.messages;
create trigger on_message_push
  after insert on public.messages
  for each row execute function public.send_push_notification();

drop trigger if exists on_call_push on public.calls;
create trigger on_call_push
  after insert on public.calls
  for each row execute function public.send_push_notification();
