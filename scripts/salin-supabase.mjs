// Menyalin mesin JavaScript dan konten ke supabase/functions/_shared agar Edge Function
// memakai mesin yang SAMA dengan aplikasi. Jalankan: npm run salin-supabase
// (`npm test` gagal jika salinan berbeda dari aslinya.)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const FILE_SALINAN = [
  'src/utils/algebra.js',
  'src/utils/literasi.js',
  'src/utils/asisten.js',
  'content/rmt.json',
  'content/m9-literasi.json',
]
export const tujuan = (f) => path.join(akar, 'supabase/functions/_shared', f)
export const asli = (f) => path.join(akar, f)

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const f of FILE_SALINAN) {
    fs.mkdirSync(path.dirname(tujuan(f)), { recursive: true })
    fs.copyFileSync(asli(f), tujuan(f))
  }
  console.log(`Tersalin ${FILE_SALINAN.length} file ke supabase/functions/_shared`)
}
