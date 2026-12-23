-- 002: ekran özeti, kanal gizleme, CSV yükleme. Önce Authentication > Users'tan kendi kullanıcınızı oluşturun.
begin;

-- O anda var olan kullanıcı(lar) okuma izni alır. Başka kayıtlı kullanıcı olmadığından emin olun.
insert into public.izinli_kullanicilar (user_id) select id from auth.users on conflict do nothing;

-- Silme yalnızca YouTube verisine uygulanır (kendi kanalınız dahil; CSV ile yüklenen diğer platformlar korunur).
create or replace function public.eski_verileri_sil() returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  delete from public.video_anliklari a
    using public.videolar v, public.kanallar k
    where a.video_id = v.id and v.kanal_id = k.id and v.platform = 'youtube'
      and a.recorded_at < now() - interval '30 days';
  delete from public.videolar v
    using public.kanallar k
    where v.kanal_id = k.id and v.platform = 'youtube'
      and v.guncellendi_at < now() - interval '30 days';
  delete from public.kanallar k
    where k.rol = 'kesif' and k.guncellendi_at < now() - interval '30 days'
      and not exists (select 1 from public.videolar v where v.kanal_id = k.id);
  delete from public.arama_onbellegi where alindi_at < now() - interval '30 days';
  delete from public.toplama_loglari where recorded_at < now() - interval '90 days';
end $$;

create view public.video_ozet with (security_invoker = true) as
select v.id, v.platform, v.platform_video_id, v.baslik, v.yayin_at, v.sure_sn, v.guncellendi_at,
       k.id as kanal_id, k.ad as kanal, k.abone, k.rol, k.veri_tipi,
       s.recorded_at as son_t, s.izlenme, s.begeni, s.yorum,
       o.recorded_at as onceki_t, o.izlenme as onceki_izlenme,
       g1.recorded_at as g1_t, g1.izlenme as g1_izlenme,
       g7.recorded_at as g7_t, g7.izlenme as g7_izlenme
from public.videolar v
join public.kanallar k on k.id = v.kanal_id and k.aktif
left join lateral (select * from public.video_anliklari a where a.video_id = v.id order by recorded_at desc limit 1) s on true
left join lateral (select * from public.video_anliklari a where a.video_id = v.id order by recorded_at desc offset 1 limit 1) o on true
left join lateral (select * from public.video_anliklari a where a.video_id = v.id and a.recorded_at < s.recorded_at
  order by abs(extract(epoch from a.recorded_at - (s.recorded_at - interval '24 hours'))) limit 1) g1 on true
left join lateral (select * from public.video_anliklari a where a.video_id = v.id and a.recorded_at < s.recorded_at
  order by abs(extract(epoch from a.recorded_at - (s.recorded_at - interval '7 days'))) limit 1) g7 on true;

revoke all on public.video_ozet from anon, authenticated;
grant select on public.video_ozet to authenticated, service_role;

create or replace function public.kanal_gizle(p_kanal bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.izinli_mi() then raise exception 'izin yok'; end if;
  update public.kanallar set aktif = false where id = p_kanal and rol <> 'kendi';
end $$;

-- CSV satırları. Örnek veri "ornek:" önekiyle ayrı tutulur, gerçek kayıtlarla asla birleşmez.
create or replace function public.ice_aktar(p_satirlar jsonb, p_rol text, p_ornek boolean) returns int
language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  onek text := case when p_ornek then 'ornek:' else '' end;
  v_kanal bigint;
  v_video bigint;
  adet int := 0;
begin
  if not public.izinli_mi() then raise exception 'izin yok'; end if;
  if p_rol not in ('kendi', 'rakip') then raise exception 'geçersiz rol'; end if;
  if jsonb_array_length(p_satirlar) > 2000 then raise exception 'en fazla 2000 satır'; end if;
  for r in select * from jsonb_to_recordset(p_satirlar) as x(
    platform text, video text, kanal text, baslik text, yayin_at timestamptz, sure_sn int,
    izlenme bigint, begeni bigint, yorum bigint)
  loop
    -- Var olan kanal adıyla eşleşirse ona bağlanır; yoksa yeni kayıt açılır.
    select id into v_kanal from public.kanallar
      where platform = r.platform and ad = r.kanal and veri_tipi = case when p_ornek then 'ornek' else 'gercek' end limit 1;
    if v_kanal is null then
      insert into public.kanallar (platform, platform_kanal_id, ad, rol, veri_tipi)
      values (r.platform, onek || 'csv:' || r.kanal, r.kanal, p_rol, case when p_ornek then 'ornek' else 'gercek' end)
      returning id into v_kanal;
    end if;
    -- YouTube bağlantısından video kimliği ayıklanır; diğerlerinde bağlantı kimlik sayılır.
    insert into public.videolar (platform, platform_video_id, kanal_id, baslik, yayin_at, sure_sn, guncellendi_at)
    values (r.platform,
            onek || coalesce(case when r.platform = 'youtube' then substring(r.video from '(?:v=|youtu\.be/|shorts/)([A-Za-z0-9_-]{11})') end, r.video),
            v_kanal, r.baslik, r.yayin_at, r.sure_sn, now())
    on conflict (platform, platform_video_id) do update set guncellendi_at = now()
    returning id into v_video;
    insert into public.video_anliklari (video_id, recorded_at, izlenme, begeni, yorum)
    values (v_video, now(), r.izlenme, r.begeni, r.yorum)
    on conflict do nothing;
    adet := adet + 1;
  end loop;
  return adet;
end $$;

revoke execute on function public.kanal_gizle(bigint), public.ice_aktar(jsonb, text, boolean) from public, anon;
grant execute on function public.kanal_gizle(bigint), public.ice_aktar(jsonb, text, boolean) to authenticated;

insert into public.sema_surumleri (surum) values (2);
commit;
