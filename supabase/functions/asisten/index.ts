// Edge Function "asisten" — Asisten Belajar (RMT + Gemini) untuk versi online.
// Logika lengkapnya ada di handler.js (diuji dengan Node). File ini hanya menyambungkan:
//  - Supabase Secrets  -> GEMINI_API_KEY, ALLOWED_ORIGINS, KUOTA_HARIAN, KUOTA_GLOBAL
//  - Database          -> fungsi pakai_kuota() (tabel kuota_asisten dengan RLS)
// Kunci API TIDAK PERNAH ditulis di kode ini; diisi dengan `npx supabase secrets set`.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import { buatHandler } from './handler.js'

const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false },
})

async function pakaiKuota(siswaId: string, batas: number, batasGlobal: number): Promise<number> {
  const { data, error } = await db.rpc('pakai_kuota', { p_siswa_id: siswaId, p_batas: batas, p_batas_global: batasGlobal })
  if (error) throw error
  return data as number
}

const handle = buatHandler({
  env: {
    GEMINI_API_KEY: Deno.env.get('GEMINI_API_KEY'),
    ALLOWED_ORIGINS: Deno.env.get('ALLOWED_ORIGINS'),
    KUOTA_HARIAN: Deno.env.get('KUOTA_HARIAN'),
    KUOTA_GLOBAL: Deno.env.get('KUOTA_GLOBAL'),
  },
  pakaiKuota,
})

Deno.serve(handle)
