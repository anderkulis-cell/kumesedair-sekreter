-- 001: kanallar, videolar, ölçüm geçmişi, arama önbelleği, toplama kayıtları.
-- Supabase > SQL Editor'da bir kez çalıştırılır. Sonraki değişiklikler 002_, 003_ … dosyalarıyla yapılır.
begin;

create table if not exists public.sema_surumleri (
  surum int primary key,
  uygulandi_at timestamptz not null default now()
);

create table public.kanallar (
  id bigint generated always as identity primary key,
  platform text not null check (platform in ('youtube', 'instagram', 'tiktok')),
  platform_kanal_id text not null,
  ad text not null,
  abone bigint,                      -- null = Veri Yok
  rol text not null default 'kesif' check (rol in ('kendi', 'rakip', 'kesif')),
  veri_tipi text not null default 'gercek' check (veri_tipi in ('gercek', 'ornek')),
  aktif boolean not null default true,
  guncellendi_at timestamptz not null default now(),
  unique (platform, platform_kanal_id)
);

create table public.videolar (
  id bigint generated always as identity primary key,
  platform text not null check (platform in ('youtube', 'instagram', 'tiktok')),
  platform_video_id text not null,
  kanal_id bigint not null references public.kanallar (id) on delete cascade,
  baslik text not null,
  yayin_at timestamptz,
  sure_sn int,
  guncellendi_at timestamptz not null default now(),
  unique (platform, platform_video_id)
);
create index on public.videolar (kanal_id, yayin_at desc);

create table public.video_anliklari (
  video_id bigint not null references public.videolar (id) on delete cascade,
  recorded_at timestamptz not null,
  izlenme bigint,
  begeni bigint,
  yorum bigint,
  primary key (video_id, recorded_at)
);

create table public.arama_onbellegi (
  sorgu text primary key,
  video_idler text[] not null,
  alindi_at timestamptz not null
);

create table public.toplama_loglari (
  id bigint generated always as identity primary key,
  recorded_at timestamptz not null default now(),
  duzey text not null check (duzey in ('bilgi', 'uyari', 'hata')),
  mesaj text not null,
  kota int
);

-- Uygulamayı okuyabilecek hesaplar. Supabase'de herkes kayıt olabildiği için yalnızca bu listedekiler görür.
create table public.izinli_kullanicilar (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.izinli_mi() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.izinli_kullanicilar where user_id = (select auth.uid())) $$;

-- YouTube kuralı: başkasına ait veri 30 günden uzun tutulmaz. Kendi kanalınız (rol = 'kendi') korunur.
create or replace function public.eski_verileri_sil() returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  delete from public.video_anliklari a
    using public.videolar v, public.kanallar k
    where a.video_id = v.id and v.kanal_id = k.id and k.rol <> 'kendi'
      and a.recorded_at < now() - interval '30 days';
  delete from public.videolar v
    using public.kanallar k
    where v.kanal_id = k.id and k.rol <> 'kendi' and v.guncellendi_at < now() - interval '30 days';
  delete from public.kanallar k
    where k.rol = 'kesif' and k.guncellendi_at < now() - interval '30 days'
      and not exists (select 1 from public.videolar v where v.kanal_id = k.id);
  delete from public.arama_onbellegi where alindi_at < now() - interval '30 days';
  delete from public.toplama_loglari where recorded_at < now() - interval '90 days';
end $$;

alter table public.sema_surumleri enable row level security;
alter table public.kanallar enable row level security;
alter table public.videolar enable row level security;
alter table public.video_anliklari enable row level security;
alter table public.arama_onbellegi enable row level security;
alter table public.toplama_loglari enable row level security;
alter table public.izinli_kullanicilar enable row level security;

create policy okuma on public.kanallar for select to authenticated using (public.izinli_mi());
create policy okuma on public.videolar for select to authenticated using (public.izinli_mi());
create policy okuma on public.video_anliklari for select to authenticated using (public.izinli_mi());
create policy okuma on public.toplama_loglari for select to authenticated using (public.izinli_mi());

revoke all on public.sema_surumleri, public.kanallar, public.videolar, public.video_anliklari,
  public.arama_onbellegi, public.toplama_loglari, public.izinli_kullanicilar from anon, authenticated;
grant select on public.kanallar, public.videolar, public.video_anliklari, public.toplama_loglari to authenticated;
grant select, insert, update, delete on public.kanallar, public.videolar, public.video_anliklari,
  public.arama_onbellegi, public.toplama_loglari to service_role;
revoke execute on function public.eski_verileri_sil() from public, anon, authenticated;
grant execute on function public.eski_verileri_sil() to service_role;
revoke execute on function public.izinli_mi() from public, anon;
grant execute on function public.izinli_mi() to authenticated;

insert into public.sema_surumleri (surum) values (1);
commit;
