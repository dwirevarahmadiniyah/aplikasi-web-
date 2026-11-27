"""Aturan Cognitive Load Theory untuk konten (padanan src/utils/clt.js)."""
from __future__ import annotations

from .literasi import memuat_jawaban

MAKS_KATA = 70
MAKS_LANGKAH = 6


def hitung_kata(teks: object) -> int:
    return len(str(teks or "").split())


def cek_soal_literasi(soal: dict) -> list[str]:
    salah: list[str] = []
    langkah = soal.get("langkah") or []
    if not langkah:
        salah.append(f"{soal['id']}: belum punya langkah")
    if len(langkah) > MAKS_LANGKAH:
        salah.append(f"{soal['id']}: {len(langkah)} langkah (maks {MAKS_LANGKAH})")
    for l in langkah:
        if not l.get("hint"):
            salah.append(f"{l['id']}: tanpa petunjuk (hint)")
        if not l.get("explain"):
            salah.append(f"{l['id']}: tanpa pembahasan (explain)")
        if not l.get("hint3"):
            salah.append(f"{l['id']}: tanpa petunjuk tingkat 3 (hint3)")
        if not l.get("contohSerupa"):
            salah.append(f"{l['id']}: tanpa contoh soal serupa (contohSerupa)")
        for f in ("hint", "hint3", "contohSerupa", "contohFormat"):
            if l.get(f) and memuat_jawaban(l[f], soal):
                salah.append(f"{l['id']}.{f}: membocorkan jawaban")
        layar = hitung_kata(f"{soal['stimulus']} {l['judul']} {l['perintah']}")
        if layar > MAKS_KATA:
            salah.append(f"{l['id']}: {layar} kata di satu layar (maks {MAKS_KATA})")
        for f in ("hint", "hint3", "contohSerupa", "explain"):
            n = hitung_kata(l.get(f))
            if n > MAKS_KATA:
                salah.append(f"{l['id']}.{f}: {n} kata (maks {MAKS_KATA})")
        if l["tipe"] == "manual" and not l.get("rubrik"):
            salah.append(f"{l['id']}: soal manual tanpa rubrik")
        tertinggi = max([0] + [r["skor"] for r in l.get("rubrik") or []])
        if tertinggi != l["maks"]:
            salah.append(f"{l['id']}: skor rubrik tertinggi {tertinggi} ≠ maks {l['maks']}")
    return salah
