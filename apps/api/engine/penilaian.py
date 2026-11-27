"""Penilaian soal Latihan dan Kuis (padanan src/utils/grading.js).

Status: benar, salah, setara (setara tetapi belum paling sederhana), format,
kosong, manual (diperiksa guru, tidak masuk nilai otomatis).
Diuji SAMA dengan mesin JavaScript memakai tests/fixtures/uraian-kasus.json.
"""
from __future__ import annotations

from .aljabar import constant_value, equivalent, is_constant, is_simplified, try_parse


def nilai_pg(soal: dict, pilihan) -> dict:
    if pilihan is None:
        return {"status": "kosong"}
    return {"status": "benar" if pilihan == soal["jawaban"] else "salah"}


def nilai_uraian(soal: dict, jawaban) -> dict:
    teks = str(jawaban if jawaban is not None else "").strip()
    if soal["tipe"] == "manual":
        return {"status": "manual" if teks else "kosong", "manual": True}
    if not teks:
        return {"status": "kosong"}
    siswa = try_parse(teks)
    if siswa is None:
        return {"status": "format"}
    if soal["tipe"] == "angka":
        if not is_constant(siswa):
            return {"status": "salah"}
        return {"status": "benar" if abs(constant_value(siswa) - soal["nilai"]) < 1e-6 else "salah"}
    kunci = try_parse(soal["kunci"])
    if kunci is None:
        return {"status": "manual", "manual": True}
    if not equivalent(siswa, kunci):
        return {"status": "salah"}
    if not is_simplified(teks):
        return {"status": "setara"}
    return {"status": "benar"}


def rekap(hasil: list[dict]) -> dict:
    """Ringkasan nilai (padanan summarize di JS). Soal manual tidak ikut nilai otomatis."""
    otomatis = [h for h in hasil if not h.get("manual")]
    dinilai = len(otomatis)
    benar = sum(1 for h in otomatis if h["status"] == "benar")
    salah = sum(1 for h in otomatis if h["status"] not in ("benar", "kosong"))
    kosong = sum(1 for h in hasil if h["status"] == "kosong")
    manual = sum(1 for h in hasil if h["status"] == "manual")
    nilai = 0 if dinilai == 0 else _bulat(benar / dinilai * 100)
    return {"total": len(hasil), "dinilai": dinilai, "benar": benar, "salah": salah, "kosong": kosong, "manual": manual, "nilai": nilai}


def _bulat(x: float) -> int:
    """Pembulatan seperti Math.round di JavaScript (0,5 dibulatkan ke atas)."""
    import math

    return math.floor(x + 0.5)
