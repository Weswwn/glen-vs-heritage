-- Anonymous comments for Glen vs Heritage.
-- Paste this whole file into the Supabase SQL Editor and press Run. It is safe to run again.
-- Then set the group password on its own (never save the real one in this repo, it is public):
--   select private.set_group_password('your group password');

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.comments (
  id bigint generated always as identity primary key,
  series text not null check (series ~ '^[a-z0-9-]{1,40}$'),
  side text not null check (side in ('glen', 'heritage')),
  body text not null check (body ~ '\S' and char_length(body) <= 280),
  created_at timestamptz not null default now()
);
create index if not exists comments_series on public.comments (series, id);
create index if not exists comments_created_at on public.comments (created_at);

-- Anyone can read. Nobody can write to the table directly, only through post_comment below.
alter table public.comments enable row level security;
revoke all on public.comments from public, anon, authenticated;
grant select on public.comments to anon;
drop policy if exists "Anyone can read comments" on public.comments;
create policy "Anyone can read comments" on public.comments for select to anon using (true);

-- The password hash lives in a schema the website cannot reach.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.settings (
  only_row boolean primary key default true check (only_row),
  password_hash text not null
);

create or replace function private.set_group_password(new_password text) returns text
language plpgsql set search_path = '' as $$
begin
  if new_password is null or char_length(new_password) < 8 then
    raise exception 'Use at least 8 characters';
  end if;
  insert into private.settings (password_hash)
  values (extensions.crypt(new_password, extensions.gen_salt('bf', 8)))
  on conflict (only_row) do update set password_hash = excluded.password_hash;
  return 'Password saved';
end $$;
revoke all on function private.set_group_password(text) from public, anon, authenticated;

create or replace function public.post_comment(password text, series text, side text, body text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from private.settings s
    where s.password_hash = extensions.crypt(post_comment.password, s.password_hash)
  ) then
    return 'wrong_password';
  end if;
  -- Stops one person flooding the page: 10 comments a minute across the whole site.
  if (select count(*) from public.comments c where c.created_at > now() - interval '1 minute') >= 10 then
    return 'too_fast';
  end if;
  insert into public.comments (series, side, body)
  values (post_comment.series, post_comment.side, trim(post_comment.body));
  return 'ok';
end $$;
revoke all on function public.post_comment(text, text, text, text) from public, anon, authenticated;
grant execute on function public.post_comment(text, text, text, text) to anon;
