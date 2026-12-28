-- JAM BUSTER provider verification
-- Run this migration in the Supabase SQL Editor before deploying the frontend.

create table if not exists public.provider_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  provider_type text not null check (provider_type in ('rider','car_driver')),
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended','needs_update')),
  full_name text not null,
  phone text not null,
  id_front_path text not null,
  id_back_path text not null,
  selfie_path text not null,
  motorcycle_type text,
  motorcycle_model text,
  motorcycle_colour text,
  motorcycle_plate text,
  permit_number text,
  permit_class text,
  permit_expiry date,
  permit_front_path text,
  permit_back_path text,
  admin_notes text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rider_vehicle_details check (
    provider_type <> 'rider' or
    (motorcycle_type is not null and motorcycle_plate is not null)
  ),
  constraint driver_permit_details check (
    provider_type <> 'car_driver' or
    (permit_number is not null and permit_class is not null and permit_expiry is not null
     and permit_front_path is not null and permit_back_path is not null)
  )
);

create index if not exists provider_verifications_status_idx
  on public.provider_verifications(status, created_at desc);

alter table public.provider_verifications enable row level security;

drop policy if exists "Providers can view own verification" on public.provider_verifications;
create policy "Providers can view own verification"
  on public.provider_verifications for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Admins can view all verifications" on public.provider_verifications;
create policy "Admins can view all verifications"
  on public.provider_verifications for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Providers can submit own verification" on public.provider_verifications;
create policy "Providers can submit own verification"
  on public.provider_verifications for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
  );

drop policy if exists "Providers can update own unreviewed submission" on public.provider_verifications;
create policy "Providers can update own unreviewed submission"
  on public.provider_verifications for update to authenticated
  using (user_id = auth.uid() and status in ('pending','needs_update'))
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );

drop policy if exists "Admins can review provider verifications" on public.provider_verifications;
create policy "Admins can review provider verifications"
  on public.provider_verifications for update to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Private document bucket. The frontend uploads objects under <auth-user-id>/<filename>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'provider-verification',
  'provider-verification',
  false,
  10485760,
  array['image/jpeg','image/png','image/webp','application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

drop policy if exists "Providers upload own verification files" on storage.objects;
create policy "Providers upload own verification files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'provider-verification'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Providers read own verification files" on storage.objects;
create policy "Providers read own verification files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'provider-verification'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    )
  );

drop policy if exists "Providers update own verification files" on storage.objects;
create policy "Providers update own verification files"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'provider-verification'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'provider-verification'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Providers delete own verification files" on storage.objects;
create policy "Providers delete own verification files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'provider-verification'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
