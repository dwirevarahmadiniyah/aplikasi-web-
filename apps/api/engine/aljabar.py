"""Mesin aljabar (padanan Python dari src/utils/algebra.js).

ATURAN: hasil fungsi di sini harus SAMA dengan versi JavaScript.
Keduanya diuji dengan kasus bersama di tests/fixtures/mesin-kasus.json.

Keamanan: masukan siswa TIDAK pernah dijalankan dengan eval() atau sympify().
Tulisan dibaca oleh tokenizer sendiri yang hanya menerima karakter yang diizinkan
(angka, huruf a-z, + - * / ^ ( ) dan titik desimal), lalu disusun menjadi objek SymPy.
"""
from __future__ import annotations

import re
from decimal import Decimal, InvalidOperation
from fractions import Fraction

import sympy as sp

SUPERSCRIPT = {"⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9"}
UNITS = re.compile(r"(cm|meter|tahun|rupiah|kg|gram|butir|buah|pensil|kelereng|orang)$")
DIIZINKAN = set("0123456789.abcdefghijklmnopqrstuvwxyz+-*/^()")
MAKS_PANJANG = 300
_SIMBOL = {c: sp.Symbol(c) for c in "abcdefghijklmnopqrstuvwxyz"}


class ParseError(ValueError):
    """Tulisan tidak dapat dibaca sebagai bentuk aljabar."""


def normalize(teks: object) -> str:
    """Merapikan tulisan jawaban siswa (sama persis dengan normalize() di JS)."""
    s = str(teks if teks is not None else "").lower().strip()
    if "=" in s:
        s = s[s.rfind("=") + 1 :]
    s = re.sub(r"[⁰¹²³⁴⁵⁶⁷⁸⁹]+", lambda m: "^" + "".join(SUPERSCRIPT[c] for c in m.group(0)), s)
    s = re.sub(r"[−–—]", "-", s)
    s = re.sub(r"[×·⋅∙]", "*", s)
    s = re.sub(r"[:÷]", "/", s)
    s = re.sub(r"rp\.?\s*(?=[0-9])", "", s)
    s = re.sub(r"\s+", "", s)
    s = UNITS.sub("", s)
    s = re.sub(r"([0-9])\.(?=[0-9]{3}(?![0-9]))", r"\1", s)  # pemisah ribuan
    s = s.replace(",", ".")  # koma desimal
    return s


def _tokenize(s: str) -> list[tuple[str, object]]:
    tokens: list[tuple[str, object]] = []
    i = 0
    while i < len(s):
        ch = s[i]
        if ch not in DIIZINKAN:
            raise ParseError(f'Karakter "{ch}" tidak dikenali')
        if ch.isascii() and ch.isdigit():
            j = i
            while j < len(s) and (s[j] == "." or (s[j].isascii() and s[j].isdigit())):
                j += 1
            try:
                nilai = sp.Rational(Fraction(Decimal(s[i:j])))
            except (InvalidOperation, ValueError) as e:
                raise ParseError("Angka tidak valid") from e
            tokens.append(("num", nilai))
            i = j
        elif "a" <= ch <= "z":
            tokens.append(("var", _SIMBOL[ch]))
            i += 1
        elif ch in "+-*/^()":
            tokens.append((ch, None))
            i += 1
        else:  # titik yang berdiri sendiri
            raise ParseError(f'Karakter "{ch}" tidak dikenali')
    return tokens


def _jumlah_suku(e: sp.Expr) -> int:
    e = sp.expand(e)
    return 0 if e == 0 else len(sp.Add.make_args(e))


def parse(teks: object) -> sp.Expr:
    s = normalize(teks)
    if not s:
        raise ParseError("Jawaban kosong")
    if len(s) > MAKS_PANJANG:
        raise ParseError("Jawaban terlalu panjang")
    tokens = _tokenize(s)
    pos = 0

    def peek():
        return tokens[pos] if pos < len(tokens) else None

    def take(t):
        nonlocal pos
        tk = peek()
        if tk is None or tk[0] != t:
            raise ParseError(f'Diharapkan "{t}"')
        pos += 1
        return tk

    def expr():
        nonlocal pos
        left = term()
        while peek() and peek()[0] in "+-":
            op = tokens[pos][0]
            pos += 1
            right = term()
            left = left + right if op == "+" else left - right
        return left

    def term():
        nonlocal pos
        left = implicit()
        while peek() and peek()[0] in ("*", "/"):
            op = tokens[pos][0]
            pos += 1
            right = implicit()
            if op == "*":
                left = left * right
            else:
                # sama dengan JS: pembagian hanya dengan SATU suku
                if _jumlah_suku(right) != 1:
                    raise ParseError("Pembagian hanya dengan satu suku")
                left = sp.expand(left * sp.expand(right) ** -1)
        return left

    def implicit():
        left = unary()
        while peek() and peek()[0] in ("num", "var", "("):
            left = left * power()
        return left

    def unary():
        nonlocal pos
        tk = peek()
        if tk and tk[0] == "-":
            pos += 1
            return -unary()
        if tk and tk[0] == "+":
            pos += 1
            return unary()
        return power()

    def power():
        nonlocal pos
        base = primary()
        while peek() and peek()[0] == "^":
            pos += 1
            neg = 1
            if peek() and peek()[0] == "-":
                pos += 1
                neg = -1
            e = take("num")[1] * neg
            if not e.is_integer or e < 0 or e > 12:
                raise ParseError("Pangkat tidak didukung")
            base = base ** int(e)
        return base

    def primary():
        nonlocal pos
        tk = peek()
        if tk is None:
            raise ParseError("Jawaban terpotong")
        if tk[0] in ("num", "var"):
            pos += 1
            return tk[1]
        if tk[0] == "(":
            pos += 1
            inner = expr()
            take(")")
            return inner
        raise ParseError("Susunan jawaban tidak dikenali")

    hasil = expr()
    if pos != len(tokens):
        raise ParseError("Susunan jawaban tidak dikenali")
    return sp.expand(hasil)


def try_parse(teks: object):
    """Parse, atau None jika tulisan tidak dikenali."""
    try:
        return parse(teks)
    except (ParseError, ZeroDivisionError, ValueError, TypeError):
        return None


def equivalent(a, b) -> bool:
    pa = try_parse(a) if isinstance(a, str) else a
    pb = try_parse(b) if isinstance(b, str) else b
    return pa is not None and pb is not None and sp.expand(pa - pb) == 0


def is_constant(p: sp.Expr) -> bool:
    return not sp.expand(p).free_symbols


def constant_value(p: sp.Expr) -> float:
    return float(sp.expand(p))


def evaluate(p: sp.Expr, nilai: dict[str, float]) -> float:
    kurang = [str(s) for s in p.free_symbols if str(s) not in nilai]
    if kurang:
        raise ValueError(f"Nilai {kurang[0]} belum diketahui")
    return float(p.subs({_SIMBOL[k]: sp.nsimplify(v) for k, v in nilai.items()}))


def is_simplified(teks: object) -> bool:
    """Apakah tulisan sudah bentuk paling sederhana? (sama dengan isSimplified() di JS)"""
    s = normalize(teks)
    if not s or re.search(r"[()*/]", s):
        return False
    suku = re.findall(r"[+-]?[^+-]+", s)
    if not suku:
        return False
    sudah = set()
    for raw in suku:
        t = re.sub(r"^[+-]", "", raw)
        if t == "" or not re.fullmatch(r"([0-9]+(\.[0-9]+)?)?([a-z](\^[0-9]+)?)*", t):
            return False
        huruf = re.sub(r"[^a-z]", "", t)
        if len(set(huruf)) != len(huruf):
            return False
        p = try_parse(raw)
        if p is None:
            return False
        if p == 0:
            return len(suku) == 1  # "0" boleh jika satu-satunya suku
        kunci = p.as_coeff_Mul()[1]
        if kunci in sudah:
            return False
        sudah.add(kunci)
    return True
