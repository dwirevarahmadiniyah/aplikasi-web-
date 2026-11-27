"""Membuat tests/fixtures/asisten-kasus.json dari mesin Python (asisten tanpa AI).

Jalankan dari folder proyek:  npm run kasus-asisten
Mesin JavaScript (src/utils/asisten.js) diuji harus menghasilkan teks yang SAMA PERSIS.
"""
import json
from pathlib import Path

import asisten
from main import LANGKAH, SOAL_DARI_LANGKAH

asisten.penyedia_aktif = lambda: None  # selalu mode tanpa AI (meskipun .env berisi kunci)

SKENARIO = [
    ("ml3-1", [("aku bingung", ""), ("apa itu distributif?", ""), ("masih bingung", ""), ("", "6y + 1"), ("aku nggak ngerti", ""), ("lagi", ""), ("lagi", ""), ("lagi", ""), ("lagi", "")]),
    ("ml3-2", [("", "-2y - 8"), ("kenapa?", ""), ("", "-2(y - 4)"), ("", "-2y + 8"), ("terus?", "")]),
    ("ml3-3", [("Beri contoh soal lain", ""), ("", "4y + 11 + x"), ("", "4y + 11")]),
    ("ml4-1", [("", "4x + 2"), ("", "K = 4s"), ("", "4 kali sisi?"), ("", "4(x + 2)")]),
    ("ml4-2", [("", "7"), ("bingung", ""), ("", "28 cm")]),
    ("ml1-1", [("aku bingung mulai dari mana", ""), ("", "2x: koefisien 2, pangkat 1"), ("terus apa?", "")]),
    ("ml2-4", [("contoh dong", ""), ("bingung", "")]),
]


def jalankan(langkah_id, giliran):
    langkah, soal = LANGKAH[langkah_id], SOAL_DARI_LANGKAH[langkah_id]
    riwayat, tahap, tingkat, hasil = [], 1, 1, []
    for pesan, jawaban in giliran:
        j = asisten.jawab(soal, langkah, tahap, tingkat, pesan, jawaban, riwayat)
        hasil.append({"pesan": pesan, "jawaban": jawaban, "harapan": {k: j[k] for k in ("balasan", "status", "tahap", "tahap_berikut", "tingkat")}})
        if pesan:
            riwayat.append({"peran": "siswa", "teks": pesan})
        riwayat.append({"peran": "asisten", "teks": j["balasan"]})
        tahap, tingkat = j["tahap_berikut"], j["tingkat"]
    return {"langkah_id": langkah_id, "giliran": hasil}


RIWAYAT_CONTOH = [{"peran": "siswa", "teks": "apa itu suku sejenis?"}, {"peran": "asisten", "teks": "Suku sejenis punya variabel dan pangkat yang sama."}]
PESAN_AI = [
    # (langkah_id, tahap, tingkat, status, pesan, riwayat, jawaban untuk diagnosis)
    ("ml3-1", 1, 1, None, "aku bingung", [], ""),
    ("ml3-1", 4, 3, "salah", "ini benar?", RIWAYAT_CONTOH, "6y + 1"),
    ("ml4-2", 2, 2, None, "", RIWAYAT_CONTOH * 5, ""),
    ("ml2-1", 5, 1, "manual", "sudah", [], ""),
]


def kasus_pesan_ai():
    hasil = []
    for lid, tahap, tingkat, status, pesan, riwayat, jawaban in PESAN_AI:
        l, soal = LANGKAH[lid], SOAL_DARI_LANGKAH[lid]
        diag = asisten.diagnosis(l, jawaban) if status == "salah" else ""
        hasil.append({
            "langkah_id": lid, "tahap": tahap, "tingkat": tingkat, "status": status, "pesan": pesan, "riwayat": riwayat, "diag": diag,
            "harapan": asisten.susun_pesan(soal, l, tahap, tingkat, status, pesan, riwayat, diag),
        })
    return hasil


if __name__ == "__main__":
    data = {
        "keterangan": "Dibuat oleh apps/api/buat_kasus_asisten.py. Mesin JS dan Python harus memberi balasan yang sama persis.",
        "skenario": [jalankan(l, g) for l, g in SKENARIO],
        "pesan_ai": kasus_pesan_ai(),
    }
    tujuan = Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "asisten-kasus.json"
    tujuan.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Tersimpan:", tujuan)
