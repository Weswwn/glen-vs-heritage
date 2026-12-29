-- Anonymous comments for Glen vs Heritage.
-- Paste this whole file into the Supabase SQL Editor and press Run. It is safe to run again.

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

-- An earlier version of this script asked for a group password.
drop function if exists public.post_comment(text, text, text, text);

create or replace function public.post_comment(series text, side text, body text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  -- Stops one person flooding the page: 10 comments a minute across the whole site.
  if (select count(*) from public.comments c where c.created_at > now() - interval '1 minute') >= 10 then
    return 'too_fast';
  end if;
  insert into public.comments (series, side, body)
  values (post_comment.series, post_comment.side, trim(post_comment.body));
  return 'ok';
end $$;
revoke all on function public.post_comment(text, text, text) from public, anon, authenticated;
grant execute on function public.post_comment(text, text, text) to anon;
