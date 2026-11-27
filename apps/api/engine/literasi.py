"""Pemeriksa langkah soal Literasi Matematika (padanan src/utils/literasi.js).

Benar/salah SELALU ditentukan kode ini, bukan AI.
"""
from __future__ import annotations

from .aljabar import constant_value, equivalent, is_constant, is_simplified, try_parse


def periksa_langkah(langkah: dict, jawaban: object) -> dict:
    teks = str(jawaban if jawaban is not None else "").strip()
    if not teks:
        return {"status": "kosong", "skor": 0}
    if langkah["tipe"] == "manual":
        return {"status": "manual", "skor": None}
    siswa = try_parse(teks)
    if siswa is None:
        return {"status": "format", "skor": 0}
    if langkah["tipe"] == "angka":
        benar = is_constant(siswa) and abs(constant_value(siswa) - langkah["nilai"]) < 1e-6
        return {"status": "benar", "skor": langkah["maks"]} if benar else {"status": "salah", "skor": 0}
    if equivalent(siswa, langkah["kunci"]):
        if langkah.get("sederhana") and not is_simplified(teks):
            return {"status": "setara", "skor": 0}
        return {"status": "benar", "skor": langkah["maks"]}
    return {"status": "salah", "skor": 0}


def rekap_soal(soal: dict, hasil: dict) -> dict:
    otomatis = maks_otomatis = maks_manual = manual_terisi = 0
    for l in soal["langkah"]:
        h = hasil.get(l["id"])
        if l["tipe"] == "manual":
            maks_manual += l["maks"]
            if h and h["status"] == "manual":
                manual_terisi += 1
        else:
            maks_otomatis += l["maks"]
            otomatis += (h or {}).get("skor") or 0
    return {
        "otomatis": otomatis,
        "maksOtomatis": maks_otomatis,
        "maksManual": maks_manual,
        "manualTerisi": manual_terisi,
        "maks": maks_otomatis + maks_manual,
    }
