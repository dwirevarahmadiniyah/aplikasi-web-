"""Backend DREAMIES MATH SQUAD (FastAPI).

Tahap 1 (kerangka): pemeriksaan langkah soal Literasi Matematika di server.
Tahap 4: Asisten Belajar AI (RMT + Gemini) ditambahkan di sini.

Jalankan (dari folder apps/api):  .venv\\Scripts\\python -m uvicorn main:app --reload --port 8000
"""
from __future__ import annotations

import json
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from engine.literasi import periksa_langkah

DIR_API = Path(__file__).resolve().parent
DIR_KONTEN = DIR_API.parent.parent / "content"
load_dotenv(DIR_API / ".env")

# Kolom yang TIDAK BOLEH terkirim ke peramban sebelum siswa menjawab
KOLOM_RAHASIA = {"kunci", "nilai", "cek", "explain", "rubrik"}


def muat_literasi() -> dict:
    return json.loads((DIR_KONTEN / "m9-literasi.json").read_text(encoding="utf-8"))


LITERASI = muat_literasi()
LANGKAH = {l["id"]: l for s in LITERASI["soal"] for l in s["langkah"]}


def tanpa_rahasia(data):
    """Salinan data tanpa kolom rahasia (rekursif)."""
    if isinstance(data, dict):
        return {k: tanpa_rahasia(v) for k, v in data.items() if k not in KOLOM_RAHASIA}
    if isinstance(data, list):
        return [tanpa_rahasia(v) for v in data]
    return data


def origins_diizinkan() -> list[str]:
    nilai = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    return [o.strip() for o in nilai.split(",") if o.strip()]


app = FastAPI(title="DREAMIES MATH SQUAD API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins_diizinkan(),
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class PermintaanPeriksa(BaseModel):
    langkah_id: str = Field(max_length=20)
    jawaban: str = Field(default="", max_length=500)


@app.get("/api/kesehatan")
def kesehatan():
    # Hanya memberi tahu apakah kunci AI sudah diisi; KUNCINYA tidak pernah dikirim.
    return {"status": "ok", "ai_siap": bool(os.getenv("GEMINI_API_KEY"))}


@app.get("/api/literasi")
def daftar_literasi():
    return tanpa_rahasia(LITERASI)


@app.post("/api/periksa")
def periksa(req: PermintaanPeriksa):
    langkah = LANGKAH.get(req.langkah_id)
    if langkah is None:
        raise HTTPException(status_code=404, detail="Langkah tidak ditemukan")
    hasil = periksa_langkah(langkah, req.jawaban)
    hasil["maks"] = langkah["maks"]
    # Pembahasan dan rubrik baru dikirim SETELAH siswa menjawab
    if hasil["status"] != "kosong":
        hasil["explain"] = langkah["explain"]
        hasil["rubrik"] = langkah["rubrik"]
    return hasil
