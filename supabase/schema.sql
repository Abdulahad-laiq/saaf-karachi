-- Saaf Karachi database. Paste all of this into Supabase > SQL Editor and press Run.
-- Safe to run again: it does not delete reports or users.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  role text not null default 'volunteer' check (role in ('volunteer', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  photo_path text not null,
  lat double precision not null check (lat between 24.6 and 25.5),
  lng double precision not null check (lng between 66.5 and 67.7),
  area text not null check (char_length(area) between 1 and 60),
  note text check (char_length(note) <= 300),
  status text not null default 'open' check (status in ('open', 'claimed', 'cleaned')),
  reporter_id uuid default auth.uid() references public.profiles (id) on delete set null,
  claimed_by uuid references public.profiles (id) on delete set null,
  volunteer_name text,
  claimed_at timestamptz,
  after_photo_path text,
  cleaned_at timestamptz,
  recyclables jsonb,
  created_at timestamptz not null default now()
);
create index if not exists reports_created_at_idx on public.reports (created_at desc);

-- Every new sign-up becomes a volunteer. Admins are promoted by hand (see README).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(nullif(left(trim(new.raw_user_meta_data ->> 'name'), 60), ''), 'Volunteer')
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Access rules -------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.reports enable row level security;

revoke all on public.profiles, public.reports from anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.reports to anon, authenticated;
grant insert (id, photo_path, lat, lng, area, note) on public.reports to authenticated;
grant delete on public.reports to authenticated;

drop policy if exists "Read own profile" on public.profiles;
create policy "Read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "Anyone can read reports" on public.reports;
create policy "Anyone can read reports" on public.reports
  for select to anon, authenticated using (true);

drop policy if exists "Signed-in users can report" on public.reports;
create policy "Signed-in users can report" on public.reports
  for insert to authenticated with check (
    reporter_id = (select auth.uid())
    and photo_path like (select auth.uid())::text || '/%'
  );

drop policy if exists "Admins can delete reports" on public.reports;
create policy "Admins can delete reports" on public.reports
  for delete to authenticated using ((select public.is_admin()));

-- Status changes only happen through these functions -------------------------
create or replace function public.claim_report(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Please log in first'; end if;
  update public.reports r
  set status = 'claimed', claimed_by = auth.uid(), claimed_at = now(),
      volunteer_name = (select name from public.profiles where id = auth.uid())
  where r.id = p_id and r.status = 'open';
  if not found then raise exception 'Someone else has already claimed this clean-up'; end if;
end $$;

create or replace function public.complete_report(p_id uuid, p_after_photo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_after_photo is null or p_after_photo not like auth.uid()::text || '/%' then
    raise exception 'Please add an after photo';
  end if;
  update public.reports
  set status = 'cleaned', after_photo_path = p_after_photo, cleaned_at = now()
  where id = p_id and status = 'claimed' and claimed_by = auth.uid();
  if not found then raise exception 'Only the volunteer who claimed this can mark it done'; end if;
end $$;

-- A volunteer can give up a claim, and an admin can free a stuck one.
create or replace function public.release_report(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.reports
  set status = 'open', claimed_by = null, claimed_at = null, volunteer_name = null
  where id = p_id and status = 'claimed' and (claimed_by = auth.uid() or public.is_admin());
  if not found then raise exception 'You cannot release this clean-up'; end if;
end $$;

-- Saves Gemini's suggestions on the reporter's own report.
create or replace function public.save_recyclables(p_id uuid, p_items jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Invalid recycling result';
  end if;
  if jsonb_array_length(p_items) > 12 or length(p_items::text) > 4000 then
    raise exception 'Invalid recycling result';
  end if;
  update public.reports set recyclables = p_items
  where id = p_id and reporter_id = auth.uid() and recyclables is null;
  if not found then raise exception 'You cannot update this report'; end if;
end $$;

-- Admin dashboard data, including who reported each pile.
create or replace function public.admin_reports()
returns table (report jsonb, reporter_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select to_jsonb(r), p.name
    from public.reports r left join public.profiles p on p.id = r.reporter_id
    order by r.created_at desc limit 1000;
end $$;

revoke execute on function public.handle_new_user(), public.is_admin(),
  public.claim_report(uuid), public.complete_report(uuid, text), public.release_report(uuid),
  public.save_recyclables(uuid, jsonb), public.admin_reports() from public, anon, authenticated;
grant execute on function public.is_admin(), public.claim_report(uuid),
  public.complete_report(uuid, text), public.release_report(uuid),
  public.save_recyclables(uuid, jsonb), public.admin_reports() to authenticated;

-- Photo storage -------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Upload to own photo folder" on storage.objects;
create policy "Upload to own photo folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
