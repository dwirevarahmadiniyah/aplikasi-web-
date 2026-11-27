-- =====================================================================
-- Kuota harian Asisten Belajar (DREAMIES MATH SQUAD)
-- Hanya menyimpan KODE ACAK perangkat (bukan nama siswa), tanggal, dan jumlah pesan.
-- Privasi anak: tidak ada nama, e-mail, nomor HP, atau tanggal lahir.
-- =====================================================================

create table if not exists public.kuota_asisten (
  siswa_id text not null check (siswa_id ~ '^[A-Za-z0-9-]{8,64}$'),
  tanggal date not null default ((now() at time zone 'Asia/Jakarta')::date),
  jumlah integer not null default 0 check (jumlah >= 0),
  primary key (siswa_id, tanggal)
);

comment on table public.kuota_asisten is 'Jumlah pesan Asisten Belajar per kode perangkat per hari. Tanpa data pribadi.';

-- RLS aktif TANPA policy: pengguna anon/authenticated tidak bisa membaca atau menulis tabel ini.
-- Hanya Edge Function (service role) yang mengubahnya lewat fungsi pakai_kuota().
alter table public.kuota_asisten enable row level security;
revoke all on table public.kuota_asisten from anon, authenticated;

-- Menambah 1 pemakaian secara atomik.
-- Hasil: sisa kuota siswa (>= 0), -1 jika kuota siswa habis, -2 jika batas harian seluruh aplikasi habis.
create or replace function public.pakai_kuota(p_siswa_id text, p_batas integer, p_batas_global integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_total integer;
  v_jumlah integer;
begin
  select coalesce(sum(jumlah), 0) into v_total from public.kuota_asisten where tanggal = v_hari;
  if v_total >= p_batas_global then
    return -2;
  end if;

  insert into public.kuota_asisten as k (siswa_id, tanggal, jumlah)
  values (p_siswa_id, v_hari, 1)
  on conflict (siswa_id, tanggal) do update
    set jumlah = k.jumlah + 1
    where k.jumlah < p_batas
  returning k.jumlah into v_jumlah;

  if v_jumlah is null then
    return -1;
  end if;
  return p_batas - v_jumlah;
end;
$$;

revoke execute on function public.pakai_kuota(text, integer, integer) from public, anon, authenticated;
grant execute on function public.pakai_kuota(text, integer, integer) to service_role;

-- Data kuota lama (lebih dari 7 hari) boleh dihapus; tidak diperlukan untuk apa pun.
create or replace function public.bersihkan_kuota_lama()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.kuota_asisten where tanggal < ((now() at time zone 'Asia/Jakarta')::date - 7);
$$;
revoke execute on function public.bersihkan_kuota_lama() from public, anon, authenticated;
grant execute on function public.bersihkan_kuota_lama() to service_role;
