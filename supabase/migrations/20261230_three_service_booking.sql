-- JAM BUSTER booking and trip system
-- Driver arrival boda transport is the provider's own arrangement and expense.
-- No default fares are inserted: configure approved UGX rates before opening bookings.
begin;

create table if not exists public.jb_providers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kind text not null check (kind in ('boda','driver')),
  approved boolean not null default false,
  online boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.jb_rates (
  kind text primary key check (kind in ('boda','driver')),
  base_ugx int not null check (base_ugx >= 0),
  per_km_ugx int not null check (per_km_ugx >= 0),
  minimum_ugx int not null check (minimum_ugx >= 0)
);
create table if not exists public.jb_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  service text not null check (service in ('driver','boda','combined')),
  pickup_label text not null, pickup_lat float8 not null, pickup_lng float8 not null,
  dest_label text not null, dest_lat float8 not null, dest_lng float8 not null,
  vehicle text,
  distance_km numeric(6,1) not null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.jb_legs (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.jb_requests(id) on delete cascade,
  kind text not null check (kind in ('boda','driver')),
  provider_id uuid references auth.users(id),
  status text not null default 'open' check (status in ('open','accepted','arrived','in_progress','completed','cancelled')),
  fare_ugx int not null,
  condition_note text,
  accepted_at timestamptz, started_at timestamptz, completed_at timestamptz, cash_received_at timestamptz,
  unique (request_id,kind)
);
create unique index if not exists jb_one_job_per_provider on public.jb_legs(provider_id)
  where status in ('accepted','arrived','in_progress');
create table if not exists public.jb_codes (
  leg_id uuid primary key references public.jb_legs(id) on delete cascade,
  start_code text not null, end_code text not null, failed_attempts int not null default 0
);
create table if not exists public.jb_locations (
  leg_id uuid primary key references public.jb_legs(id) on delete cascade,
  lat float8 not null, lng float8 not null, accuracy float8,
  updated_at timestamptz not null default now()
);

-- Sync provider approval from the existing identity and permit review workflow.
create or replace function public.jb_sync_provider_verification()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status = 'approved' then
    insert into public.jb_providers(user_id,kind,approved,online)
    values(new.user_id,case when new.provider_type='rider' then 'boda' else 'driver' end,true,false)
    on conflict(user_id) do update set kind=excluded.kind,approved=true,online=false;
  else
    update public.jb_providers set approved=false,online=false
    where user_id=new.user_id;
  end if;
  return new;
end $$;
drop trigger if exists jb_provider_verification_sync on public.provider_verifications;
create trigger jb_provider_verification_sync
after insert or update of status,provider_type on public.provider_verifications
for each row execute function public.jb_sync_provider_verification();

insert into public.jb_providers(user_id,kind,approved,online)
select user_id,case when provider_type='rider' then 'boda' else 'driver' end,true,false
from public.provider_verifications where status='approved'
on conflict(user_id) do update set kind=excluded.kind,approved=true,online=false;

create or replace function public.jb_is_customer(p_request uuid) returns boolean
language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.jb_requests where id=p_request and customer_id=auth.uid()) $$;
create or replace function public.jb_is_assigned(p_request uuid) returns boolean
language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.jb_legs where request_id=p_request and provider_id=auth.uid() and status<>'cancelled') $$;

alter table public.jb_providers enable row level security;
alter table public.jb_rates enable row level security;
alter table public.jb_requests enable row level security;
alter table public.jb_legs enable row level security;
alter table public.jb_codes enable row level security;
alter table public.jb_locations enable row level security;
revoke all on public.jb_providers,public.jb_rates,public.jb_requests,public.jb_legs,public.jb_codes,public.jb_locations from anon,authenticated;
grant select on public.jb_providers,public.jb_rates,public.jb_requests,public.jb_legs,public.jb_codes,public.jb_locations to authenticated;
drop policy if exists jb_own_provider_read on public.jb_providers;
create policy jb_own_provider_read on public.jb_providers for select to authenticated using(user_id=auth.uid());
drop policy if exists jb_rates_read on public.jb_rates;
create policy jb_rates_read on public.jb_rates for select to authenticated using(true);
drop policy if exists jb_request_read on public.jb_requests;
create policy jb_request_read on public.jb_requests for select to authenticated using(customer_id=auth.uid() or public.jb_is_assigned(id));
drop policy if exists jb_leg_read on public.jb_legs;
create policy jb_leg_read on public.jb_legs for select to authenticated using(provider_id=auth.uid() or public.jb_is_customer(request_id));
drop policy if exists jb_code_read on public.jb_codes;
create policy jb_code_read on public.jb_codes for select to authenticated using(exists(select 1 from public.jb_legs l where l.id=leg_id and public.jb_is_customer(l.request_id)));
drop policy if exists jb_location_read on public.jb_locations;
create policy jb_location_read on public.jb_locations for select to authenticated using(exists(select 1 from public.jb_legs l where l.id=leg_id and l.status in ('accepted','arrived','in_progress') and (l.provider_id=auth.uid() or public.jb_is_customer(l.request_id))));

create or replace function public.jb_set_online(p_online boolean) returns void
language plpgsql security definer set search_path=public as $fn$
begin
 update public.jb_providers p set online=p_online
 where p.user_id=auth.uid() and p.approved
 and (p.kind<>'driver' or exists(
   select 1 from public.provider_verifications v
   where v.user_id=p.user_id and v.status='approved' and v.permit_expiry>=current_date
 ));
 if not found then raise exception 'Your provider approval must be current and, for drivers, your permit must not be expired'; end if;
end $fn$;

create or replace function public.jb_create_request(
 p_service text,p_pickup_label text,p_pickup_lat float8,p_pickup_lng float8,
 p_dest_label text,p_dest_lat float8,p_dest_lng float8,p_vehicle text default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid; v_km numeric; v_count int; r record; v_leg uuid;
begin
 if auth.uid() is null then raise exception 'Please log in'; end if;
 if coalesce(trim(p_pickup_label),'')='' or coalesce(trim(p_dest_label),'')='' then raise exception 'Enter pickup and destination details'; end if;
 if p_service not in ('driver','boda','combined') then raise exception 'Unknown service'; end if;
 if not coalesce(p_pickup_lat between -1.6 and 4.3 and p_dest_lat between -1.6 and 4.3 and p_pickup_lng between 29.5 and 35.1 and p_dest_lng between 29.5 and 35.1,false) then raise exception 'Pickup and destination must be in Uganda'; end if;
 if p_service<>'boda' and coalesce(trim(p_vehicle),'')='' then raise exception 'Enter your car and number plate'; end if;
 select count(*) into v_count from public.jb_rates where (p_service='combined' and kind in ('boda','driver')) or kind=p_service;
 if v_count <> case when p_service='combined' then 2 else 1 end then raise exception 'Service rates are not configured yet. Please try again later'; end if;
 perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
 update public.jb_legs l set status='cancelled' from public.jb_requests q where q.id=l.request_id and q.customer_id=auth.uid() and l.status='open' and q.created_at<now()-interval '30 minutes';
 if exists(select 1 from public.jb_legs l join public.jb_requests q on q.id=l.request_id where q.customer_id=auth.uid() and l.status not in ('completed','cancelled')) then raise exception 'You already have an active request'; end if;
 v_km:=round((1.3*12742*asin(sqrt(power(sin(radians(p_dest_lat-p_pickup_lat)/2),2)+cos(radians(p_pickup_lat))*cos(radians(p_dest_lat))*power(sin(radians(p_dest_lng-p_pickup_lng)/2),2))))::numeric,1);
 if v_km<0.2 then raise exception 'Destination is too close to pickup'; end if;
 insert into public.jb_requests(customer_id,service,pickup_label,pickup_lat,pickup_lng,dest_label,dest_lat,dest_lng,vehicle,distance_km)
 values(auth.uid(),p_service,left(p_pickup_label,200),p_pickup_lat,p_pickup_lng,left(p_dest_label,200),p_dest_lat,p_dest_lng,case when p_service<>'boda' then left(trim(p_vehicle),200) end,v_km) returning id into v_id;
 for r in select * from public.jb_rates where (p_service='combined' and kind in ('boda','driver')) or kind=p_service loop
  insert into public.jb_legs(request_id,kind,fare_ugx) values(v_id,r.kind,greatest(r.minimum_ugx,(ceil((r.base_ugx+r.per_km_ugx*v_km)/500.0)*500)::int)) returning id into v_leg;
  insert into public.jb_codes(leg_id,start_code,end_code) values(v_leg,lpad(floor(random()*10000)::int::text,4,'0'),lpad(floor(random()*10000)::int::text,4,'0'));
 end loop;
 return v_id;
end $$;

create or replace function public.jb_open_jobs()
returns table(leg_id uuid,kind text,service text,pickup_label text,dest_label text,pickup_lat float8,pickup_lng float8,distance_km numeric,fare_ugx int,created_at timestamptz)
language sql stable security definer set search_path=public as $$
 select l.id,l.kind,q.service,q.pickup_label,q.dest_label,round(q.pickup_lat::numeric,5)::float8,round(q.pickup_lng::numeric,5)::float8,q.distance_km,l.fare_ugx,q.created_at
 from public.jb_legs l join public.jb_requests q on q.id=l.request_id join public.jb_providers p on p.user_id=auth.uid() and p.approved and p.online and p.kind=l.kind
 where (l.kind<>'driver' or exists(select 1 from public.provider_verifications v where v.user_id=p.user_id and v.status='approved' and v.permit_expiry>=current_date))
 and l.status='open' and q.customer_id<>auth.uid() and q.created_at>now()-interval '30 minutes' order by q.created_at limit 30
$$;
create or replace function public.jb_accept(p_leg uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 update public.jb_legs l set provider_id=auth.uid(),status='accepted',accepted_at=now()
 from public.jb_requests q,public.jb_providers p
 where l.id=p_leg and l.status='open' and q.id=l.request_id and q.customer_id<>auth.uid()
 and q.created_at>now()-interval '30 minutes' and p.user_id=auth.uid() and p.approved and p.online and p.kind=l.kind
 and (l.kind<>'driver' or exists(select 1 from public.provider_verifications v where v.user_id=p.user_id and v.status='approved' and v.permit_expiry>=current_date));
 if not found then raise exception 'This request is no longer available'; end if;
exception when unique_violation then raise exception 'Finish your current job first';
end $$;
create or replace function public.jb_advance(p_leg uuid,p_code text default null,p_note text default null) returns boolean
language plpgsql security definer set search_path=public as $$
declare l public.jb_legs; c public.jb_codes;
begin
 select * into l from public.jb_legs where id=p_leg and provider_id=auth.uid() for update;
 if not found then raise exception 'Not your job'; end if;
 if l.status='accepted' then update public.jb_legs set status='arrived' where id=p_leg; return true; end if;
 if l.status not in ('arrived','in_progress') then raise exception 'This job cannot be advanced'; end if;
 select * into c from public.jb_codes where leg_id=p_leg;
 if c.failed_attempts>=5 then raise exception 'Too many wrong codes. Contact support'; end if;
 if p_code is distinct from case when l.status='arrived' then c.start_code else c.end_code end then
  update public.jb_codes set failed_attempts=failed_attempts+1 where leg_id=p_leg; return false;
 end if;
 if l.status='arrived' then
  if l.kind='driver' and coalesce(trim(p_note),'')='' then raise exception 'Record the vehicle condition before starting'; end if;
  update public.jb_legs set status='in_progress',started_at=now(),condition_note=left(p_note,500) where id=p_leg;
 else
  update public.jb_legs set status='completed',completed_at=now() where id=p_leg;
  delete from public.jb_locations where leg_id=p_leg;
 end if;
 update public.jb_codes set failed_attempts=0 where leg_id=p_leg; return true;
end $$;
create or replace function public.jb_release(p_leg uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 update public.jb_legs set status='open',provider_id=null,accepted_at=null where id=p_leg and provider_id=auth.uid() and status in ('accepted','arrived');
 if not found then raise exception 'This request cannot be released'; end if;
 delete from public.jb_locations where leg_id=p_leg;
end $$;
create or replace function public.jb_cancel(p_request uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.jb_is_customer(p_request) then raise exception 'Not your request'; end if;
 perform 1 from public.jb_legs where request_id=p_request for update;
 if exists(select 1 from public.jb_legs where request_id=p_request and status in ('in_progress','completed')) then raise exception 'A trip has started and cannot be cancelled'; end if;
 update public.jb_legs set status='cancelled' where request_id=p_request;
 update public.jb_requests set cancelled_at=now() where id=p_request;
 delete from public.jb_locations where leg_id in(select id from public.jb_legs where request_id=p_request);
end $$;
create or replace function public.jb_send_location(p_leg uuid,p_lat float8,p_lng float8,p_accuracy float8) returns void
language plpgsql security definer set search_path=public as $$
begin
 if p_lat not between -1.6 and 4.3 or p_lng not between 29.5 and 35.1 then raise exception 'Location is outside the supported service area'; end if;
 if not exists(select 1 from public.jb_legs where id=p_leg and provider_id=auth.uid() and status in ('accepted','arrived','in_progress')) then raise exception 'No active job'; end if;
 insert into public.jb_locations(leg_id,lat,lng,accuracy) values(p_leg,p_lat,p_lng,p_accuracy)
 on conflict(leg_id) do update set lat=excluded.lat,lng=excluded.lng,accuracy=excluded.accuracy,updated_at=now();
end $$;
create or replace function public.jb_contacts(p_request uuid)
returns table(leg_id uuid,role text,full_name text,phone text)
language sql stable security definer set search_path=public as $$
 select l.id,case when q.customer_id=auth.uid() then l.kind else 'customer' end,pr.full_name::text,pr.phone::text
 from public.jb_legs l join public.jb_requests q on q.id=l.request_id
 join public.profiles pr on pr.id=case when q.customer_id=auth.uid() then l.provider_id else q.customer_id end
 where q.id=p_request and l.status in ('accepted','arrived','in_progress') and (q.customer_id=auth.uid() or l.provider_id=auth.uid())
$$;

do $$ declare f record; begin
 for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'jb\_%' escape '\'
 loop execute format('revoke all on function %s from public,anon',f.sig); execute format('grant execute on function %s to authenticated',f.sig); end loop;
end $$;
commit;
