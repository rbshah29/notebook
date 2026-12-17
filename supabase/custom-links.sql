-- ============================================================================
-- Custom share links: a shared note can also be opened at /<name>, e.g. /abcd-1.
--
-- Run once in Supabase → SQL Editor, after sharing-and-images.sql. Safe to re-run.
-- Until it has run, sharing works as before with random links only.
--
-- Unlike the random links, a custom name can be guessed, so it is opt-in per note.
-- ============================================================================

begin;

alter table public.documents
  add column if not exists share_slug text unique;

-- Same rules as lib/slug.ts. Reserved names are (or may become) real pages of the app.
alter table public.documents drop constraint if exists documents_share_slug_check;
alter table public.documents add constraint documents_share_slug_check check (
  share_slug is null or (
    char_length(share_slug) between 3 and 50
    and share_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and share_slug not in ('share', 'api', 'app', 'admin', 'login', 'logout', 'signup', 'settings', 'account', 'notes', 'new', 'help', 'about')
  )
);

-- A name only lasts while the note is shared: turning sharing off (or PIN-locking the note,
-- which clears share_token) frees it, so sharing again later can't quietly revive an old link.
create or replace function public.clear_share_slug()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.share_token is null then
    new.share_slug := null;
  end if;
  return new;
end $$;
drop trigger if exists clear_share_slug on public.documents;
create trigger clear_share_slug before insert or update on public.documents
  for each row execute function public.clear_share_slug();

-- Returns one shared note for a name you already know. There is no way to list names.
create or replace function public.get_shared_note_by_slug(slug text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object('title', d.title, 'content', d.content, 'updated_at', d.updated_at)
  from public.documents d
  where d.share_slug = lower(slug) and d.share_token is not null
$$;

revoke all on function public.get_shared_note_by_slug(text) from public;
grant execute on function public.get_shared_note_by_slug(text) to anon, authenticated;

commit;

-- Make the API pick up the new column and function right away.
notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------------
-- Verify
-- ---------------------------------------------------------------------------
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'documents' and column_name = 'share_slug';
