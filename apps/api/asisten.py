"""Asisten Belajar AI — model Rigorous Mathematical Thinking (RMT).

Prinsip:
- 6 tahap RMT (content/rmt.json), satu langkah per giliran, petunjuk 3 tingkat.
- MESIN (engine/literasi.py) yang menentukan benar/salah. AI hanya menyusun kalimat bimbingan.
- AI TIDAK PERNAH menerima kunci, nilai, pembahasan, atau rubrik.
- Balasan AI yang membocorkan jawaban dibuang dan diganti teks bawaan.
- Kunci API hanya dibaca dari .env di server. Kuota harian per siswa.
- Jika kunci belum diisi atau AI gagal, asisten tetap bekerja dengan teks bawaan.
"""
from __future__ import annotations

import json
import os
import re
from datetime import date
from pathlib import Path

import httpx

import sympy as sp

from engine.aljabar import try_parse
from engine.literasi import memuat_jawaban, periksa_langkah

DIR_KONTEN = Path(__file__).resolve().parent.parent.parent / "content"
RMT = json.loads((DIR_KONTEN / "rmt.json").read_text(encoding="utf-8"))
TAHAP = {t["id"]: t for t in RMT["tahap"]}
MAKS_BALASAN = 600

PENYEDIA = {
    "gemini": {
        "url": "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        "kunci_env": "GEMINI_API_KEY",
        # Dicoba berurutan: jika satu model sibuk (503) atau sudah dihapus (404), pakai berikutnya.
        # Nama "latest" otomatis mengikuti versi terbaru dari Google.
        "model": ["gemini-flash-latest", "gemini-flash-lite-latest", "gemini-3.5-flash"],
    },
    "deepseek": {
        "url": "https://api.deepseek.com/chat/completions",
        "kunci_env": "DEEPSEEK_API_KEY",
        "model": ["deepseek-chat"],
    },
}

STATUS_MESIN = {
    "benar": "Mesin sudah memeriksa: jawabanmu di kotak sudah benar. Hebat!",
    "salah": "Mesin sudah memeriksa: jawabanmu di kotak belum tepat. Tidak apa-apa, kita perbaiki bersama.",
    "setara": "Mesin sudah memeriksa: hasilmu sudah setara, tapi masih bisa dijabarkan lagi.",
    "format": "Mesin belum bisa membaca tulisanmu. Coba tulis seperti contoh penulisan di kotak jawaban.",
    "manual": "Jawaban penjelasanmu nanti diperiksa guru.",
}

# Dipakai jika semua bahan petunjuk sudah pernah disampaikan (agar tidak mengulang)
PENUTUP = [
    "Kamu sudah berusaha, bagus! Tulis apa pun yang kamu pikirkan di kotak jawaban, lalu tekan Periksa. Mesin akan memberi tahu apakah sudah tepat.",
    "Coba lihat lagi contoh soal serupa tadi, lalu tiru caranya satu baris demi satu baris untuk soalmu.",
    "Setelah kamu menekan Periksa, pembahasan langkah ini akan muncul. Kamu bisa mempelajarinya pelan-pelan.",
    "Boleh juga istirahat sebentar, lalu baca soalnya sekali lagi dengan tenang. Kamu pasti bisa!",
]
KATA_CONTOH = re.compile(r"contoh", re.I)


def penyedia_aktif() -> dict | None:
    """Penyedia AI yang siap dipakai, atau None jika kuncinya belum diisi."""
    nama = os.getenv("AI_PROVIDER", "gemini").lower()
    p = PENYEDIA.get(nama)
    if not p or not os.getenv(p["kunci_env"]):
        return None
    pilihan = (os.getenv("AI_MODEL") or "").strip()  # AI_MODEL kosong = pakai daftar bawaan
    return {**p, "nama": nama, "model": [pilihan] if pilihan else list(p["model"])}


class Kuota:
    """Kuota pesan harian per siswa (disimpan di memori server)."""

    def __init__(self):
        self._hitung: dict[tuple[str, str], int] = {}

    def batas(self) -> int:
        return int(os.getenv("KUOTA_HARIAN", "30"))

    def pakai(self, siswa_id: str) -> int | None:
        """Mengurangi kuota. Mengembalikan sisa kuota, atau None jika sudah habis."""
        kunci = (siswa_id, date.today().isoformat())
        n = self._hitung.get(kunci, 0)
        if n >= self.batas():
            return None
        self._hitung[kunci] = n + 1
        return self.batas() - n - 1


def tentukan_tahap(tahap: int, status: str | None) -> tuple[int, int]:
    """(tahap yang dibahas sekarang, tahap untuk giliran berikutnya)."""
    tahap = max(1, min(6, tahap))
    if status in ("salah", "setara", "format"):
        sekarang = 4
    elif status in ("benar", "manual"):
        sekarang = max(5, tahap)
    else:
        sekarang = tahap
    if sekarang < 3:
        berikut = sekarang + 1
    elif sekarang == 3:
        berikut = 4
    elif sekarang == 4:
        berikut = 4  # tetap melaksanakan sampai mesin menyatakan benar
    else:
        berikut = 6
    return sekarang, berikut


def _nama_suku(monomial) -> str:
    if monomial == 1:
        return "angka tanpa huruf (konstanta)"
    teks = str(monomial).replace("**2", "²").replace("**3", "³").replace("*", "")
    return f"suku {teks}"


def diagnosis(langkah: dict, jawaban: str) -> str:
    """Bagian mana yang sudah tepat / perlu dicek, TANPA menyebut nilai jawabannya.

    Dipakai agar bimbingan tepat sasaran, misalnya untuk 6y + 1 (kunci 6y + 3):
    "Bagian yang sudah tepat: suku y. Bagian yang perlu dicek: angka tanpa huruf (konstanta)."
    """
    if langkah["tipe"] != "ekspresi":
        return ""
    siswa, kunci = try_parse(jawaban), try_parse(langkah["kunci"])
    if siswa is None or kunci is None:
        return ""
    ds, dk = sp.expand(siswa).as_coefficients_dict(), sp.expand(kunci).as_coefficients_dict()
    tepat = [m for m in dk if ds.get(m, 0) == dk[m]]
    dicek = [m for m in dk if ds.get(m, 0) != dk[m]]
    lebih = [m for m in ds if m not in dk and ds[m] != 0]
    urut = lambda xs: sorted(xs, key=lambda m: (m == 1, str(m)))
    bagian = []
    if tepat and (dicek or lebih):
        bagian.append("Bagian yang sudah tepat: " + ", ".join(_nama_suku(m) for m in urut(tepat)) + ".")
    if dicek:
        bagian.append("Bagian yang perlu dicek: " + ", ".join(_nama_suku(m) for m in urut(dicek)) + ".")
    if lebih:
        bagian.append("Ada bagian yang seharusnya tidak muncul: " + ", ".join(_nama_suku(m) for m in urut(lebih)) + ".")
    return " ".join(bagian)


def _ringkas(teks: str) -> str:
    return re.sub(r"[^a-z0-9]", "", str(teks).lower())


def _sudah_diucapkan(teks: str, riwayat: list[dict]) -> bool:
    r = _ringkas(teks)
    return any(m["peran"] == "asisten" and r and r in _ringkas(m["teks"]) for m in riwayat)


def tentukan_tingkat(tingkat_diminta: int, riwayat: list[dict]) -> int:
    """Petunjuk otomatis makin jelas setiap kali siswa bertanya lagi pada langkah yang sama."""
    giliran_sebelumnya = sum(1 for m in riwayat if m["peran"] == "siswa")
    return max(1, min(3, max(tingkat_diminta, 1 + giliran_sebelumnya)))


def bahan_petunjuk(langkah: dict, tahap: int, tingkat: int) -> list[str]:
    """Bahan yang BOLEH dipakai pada tingkat ini (semuanya sudah diuji tidak membocorkan jawaban)."""
    semua = [TAHAP[tahap]["bawaan"], langkah["hint"], langkah["hint3"], langkah["contohSerupa"]]
    return semua[: {1: 1, 2: 2}.get(tingkat, 4)]


def jawaban_bawaan(langkah: dict, tahap: int, tingkat: int, status: str | None, riwayat: list[dict], pesan: str = "", diag: str = "") -> str:
    """Teks bawaan (tanpa AI) yang tidak pernah mengulang kalimat sebelumnya."""
    bagian = []
    if status in STATUS_MESIN and not _sudah_diucapkan(STATUS_MESIN[status], riwayat):
        bagian.append(STATUS_MESIN[status])
    if diag:
        bagian.append(diag)
    urutan = [TAHAP[tahap]["bawaan"], langkah["hint"], langkah["hint3"], langkah["contohSerupa"]]
    mulai = 3 if KATA_CONTOH.search(pesan or "") else tingkat - 1
    calon = urutan[mulai:] + urutan[:mulai] + PENUTUP
    pilihan = next((c for c in calon if not _sudah_diucapkan(c, riwayat)), PENUTUP[len(riwayat) % len(PENUTUP)])
    bagian.append(pilihan)
    return " ".join(bagian)


SISTEM = (
    "Kamu adalah Asisten Belajar matematika yang sabar untuk siswa SMP kelas VII–VIII di Indonesia. "
    "Kamu memakai model Rigorous Mathematical Thinking (RMT): membimbing langkah demi langkah agar siswa berpikir sendiri.\n"
    "Cara menjawab:\n"
    "1. Tanggapi dulu pesan siswa secara langsung. Jika siswa bertanya arti istilah (misalnya distributif, koefisien, suku sejenis), "
    "jelaskan artinya dengan bahasa sederhana dan satu contoh kecil yang angkanya berbeda dari soal.\n"
    "2. Lalu beri SATU langkah kecil berikutnya atau SATU pertanyaan.\n"
    "3. Jika siswa masih bingung, JANGAN mengulang penjelasan yang sama. Ganti cara: pecah menjadi langkah yang lebih kecil, "
    "pakai contoh soal serupa dari bahan, atau tanyakan bagian mana yang membingungkan.\n"
    "4. Jangan mengulang kalimat, sapaan, atau pertanyaan yang sudah kamu tulis sebelumnya. Jangan membuka dengan sapaan 'Halo', "
    "dan jangan memakai kalimat penghibur yang sama berulang kali.\n"
    "5. JANGAN PERNAH memberi jawaban akhir soal ini, hasil hitungan langkah ini, atau bentuk sederhananya. "
    "Contoh serupa wajib memakai angka yang berbeda.\n"
    "6. Benar/salah sudah diperiksa mesin dan diberikan kepadamu; jangan menilai sendiri. Jika mesin menyatakan belum tepat, "
    "sampaikan dengan lembut dan tunjukkan bagian yang perlu dicek, tanpa memberi jawabannya.\n"
    "7. Maksimal 3 kalimat pendek. Bahasa Indonesia sederhana, ramah, tidak menggurui.\n"
    "8. Tulis matematika sebagai teks biasa seperti 4y + 3 atau x², tanpa LaTeX, tanpa tanda $, tanpa markdown.\n"
    "9. Jangan meminta data pribadi. Jika siswa membahas hal di luar soal, ajak kembali ke soal dengan ramah."
)


def susun_pesan(soal: dict, langkah: dict, tahap: int, tingkat: int, status: str | None, pesan_siswa: str, riwayat: list[dict] | None = None, diag: str = "") -> list[dict]:
    """Pesan untuk AI. Sengaja TIDAK memuat kunci, nilai, pembahasan, atau rubrik."""
    t = TAHAP[tahap]
    konteks = {
        "soal": soal["stimulus"],
        "langkah_yang_dikerjakan": f"{langkah['judul']}: {langkah['perintah']}",
        "tahap_RMT": f"{t['id']}. {t['nama']} — {t['tujuan']}",
        "tingkat_petunjuk": f"{tingkat} dari 3 (makin tinggi, makin konkret)",
        "bahan_petunjuk_yang_boleh_dipakai": bahan_petunjuk(langkah, tahap, tingkat),
        "hasil_pemeriksaan_mesin": STATUS_MESIN.get(status, "siswa belum mengirim jawaban baru untuk diperiksa"),
    }
    if diag:
        konteks["rincian_pemeriksaan_mesin"] = diag + " Arahkan siswa HANYA ke bagian yang perlu dicek; jangan suruh mengulang bagian yang sudah tepat."
    pesan = [{"role": "system", "content": SISTEM + "\nKonteks: " + json.dumps(konteks, ensure_ascii=False)}]
    for m in (riwayat or [])[-8:]:
        pesan.append({"role": "user" if m["peran"] == "siswa" else "assistant", "content": m["teks"]})
    pesan.append({"role": "user", "content": pesan_siswa or "Aku minta bimbingan untuk langkah ini."})
    return pesan


def rapikan_balasan(teks: str) -> str:
    """Membuang sisa format LaTeX/markdown agar tampil rapi untuk siswa."""
    teks = teks.replace("$", "").replace("**", "").replace(r"\cdot", "·").replace(r"\times", "×")
    return re.sub(r"\s+", " ", teks).strip()


def panggil_ai(pesan: list[dict]) -> str:
    """Memanggil AI lewat endpoint kompatibel OpenAI (/chat/completions)."""
    p = penyedia_aktif()
    if p is None:
        raise RuntimeError("Kunci AI belum diisi")
    galat: Exception = RuntimeError("Tidak ada model AI")
    for model in p["model"]:
        r = httpx.post(
            p["url"],
            headers={"Authorization": f"Bearer {os.getenv(p['kunci_env'])}", "Content-Type": "application/json"},
            json={"model": model, "messages": pesan, "temperature": 0.6, "max_tokens": 1024},
            timeout=15,
        )
        if r.status_code in (404, 429, 500, 503):  # model dihapus / sibuk / batas: coba model berikutnya
            galat = RuntimeError(f"{model}: HTTP {r.status_code}")
            continue
        r.raise_for_status()
        teks = rapikan_balasan(r.json()["choices"][0]["message"].get("content") or "")
        if teks:
            return teks
        galat = RuntimeError(f"{model}: balasan kosong")
    raise galat


def jawab(soal: dict, langkah: dict, tahap: int, tingkat: int, pesan_siswa: str, jawaban: str, riwayat: list[dict] | None = None) -> dict:
    # Seluruh riwayat dipakai untuk mencegah pengulangan; AI hanya menerima 8 pesan terakhir (lihat susun_pesan)
    riwayat = [m for m in (riwayat or []) if m.get("peran") in ("siswa", "asisten") and m.get("teks")][-20:]
    status = periksa_langkah(langkah, jawaban)["status"] if jawaban.strip() else None
    diag = diagnosis(langkah, jawaban) if status == "salah" else ""
    sekarang, berikut = tentukan_tahap(tahap, status)
    tingkat = tentukan_tingkat(tingkat, riwayat)

    sumber, disaring = "bawaan", False
    balasan = jawaban_bawaan(langkah, sekarang, tingkat, status, riwayat, pesan_siswa, diag)
    if penyedia_aktif() is not None:
        try:
            teks_ai = panggil_ai(susun_pesan(soal, langkah, sekarang, tingkat, status, pesan_siswa, riwayat, diag))
            if len(teks_ai) > MAKS_BALASAN or memuat_jawaban(teks_ai, soal) or _sudah_diucapkan(teks_ai, riwayat):
                disaring = True  # bocor / terlalu panjang / mengulang: pakai teks bawaan yang belum pernah diucapkan
            else:
                balasan, sumber = teks_ai, "ai"
        except Exception:  # jaringan/kuota AI bermasalah: tetap pakai teks bawaan
            pass

    return {
        "balasan": balasan,
        "sumber": sumber,
        "disaring": disaring,
        "status": status,
        "tahap": sekarang,
        "tahap_nama": TAHAP[sekarang]["nama"],
        "tahap_berikut": berikut,
        "tingkat": tingkat,
    }
