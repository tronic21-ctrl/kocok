#!/usr/bin/env python3
"""Berapa denda tidak membuka amplop supaya memegang banyak alamat tidak menguntungkan?

Model:
- Penyerang memegang beberapa alamat dan membuka amplop paling akhir. Ini batas atas: di dunia nyata
  dia harus memenangi perlombaan menjadi yang terakhir.
- Setiap putaran dia melihat hasil undian untuk tiap kombinasi alamat yang dibuka, lalu memilih yang
  paling menguntungkan. Setiap alamat yang tidak dibuka kena denda.
- Hasil tiap kombinasi diperlakukan acak dan saling lepas. Peluang satu putaran dari model ini dicocokkan
  dengan keccak sungguhan di test/security/KocokSybilSimulation.t.sol.
- Keuntungan = kredit pemenang: uang yang dibawa kabur kalau dia berhenti menyetor setelah menang.
  Pot yang mengecil setelah dia kabur tidak dihitung, sehingga angkanya batas atas.
- Pada coverage 100%, kredit selalu 0.
- Denda batal kalau yang membuka lebih sedikit dari yang menahan, sama dengan kontrak. Anggota jujur selalu membuka.

Cara pakai: python3 script/simulasi_denda.py [--tabel | --xor]
"""
import random
import sys
from functools import lru_cache
from itertools import product
from math import comb

C = 100.0  # setoran
G = 100.0  # jaminan


def credit(members, coverage, won_round):
    remaining = members - won_round
    held = max(0.0, coverage * remaining * C - G)
    return max(0.0, remaining * C - held - G)


def fine_paid(fine, own, honest, opened_own):
    withheld = own - opened_own
    if honest + opened_own < withheld:
        return 0.0
    return fine * withheld


def solve(members, attackers, coverage, fine):
    """Nilai harapan total kredit - denda, kalau penyerang memilih kombinasi terbaik tiap putaran."""

    @lru_cache(maxsize=None)
    def value(round_no, own, honest):
        if own == 0 or round_no > members:
            return 0.0
        if honest == 0:
            # sisa kandidat hanya alamat penyerang, tidak ada yang bisa dipilih lagi
            return credit(members, coverage, round_no) + value(round_no + 1, own - 1, 0)

        win = credit(members, coverage, round_no) + value(round_no + 1, own - 1, honest)
        lose = value(round_no + 1, own, honest - 1)

        options = [s for s in range(own + 1) for _ in range(comb(own, s))]
        total = 0.0
        for outcome in product((True, False), repeat=len(options)):
            probability = 1.0
            best = None
            for s, is_own in zip(options, outcome):
                p_own = s / (honest + s)
                probability *= p_own if is_own else 1 - p_own
                payoff = (win if is_own else lose) - fine_paid(fine, own, honest, s)
                best = payoff if best is None else max(best, payoff)
            total += probability * best
        return total

    return value(1, attackers, members - attackers)


def fair(members, attackers, coverage):
    """Semua alamat selalu dibuka, tanpa memilih kombinasi."""

    @lru_cache(maxsize=None)
    def value(round_no, own, honest):
        if own == 0 or round_no > members:
            return 0.0
        p_own = own / (own + honest)
        win = credit(members, coverage, round_no) + value(round_no + 1, own - 1, honest)
        lose = value(round_no + 1, own, honest - 1) if honest else 0.0
        return p_own * win + (1 - p_own) * lose

    return value(1, attackers, members - attackers)


def break_even(members, attackers, coverage):
    base = fair(members, attackers, coverage)
    low, high = 0.0, 20 * members * C
    for _ in range(50):
        mid = (low + high) / 2
        if solve(members, attackers, coverage, mid) - base > 1e-7:
            low = mid
        else:
            high = mid
    return high


def min_coverage_bps(members, fine=C):
    """Coverage terkecil, dibulatkan ke atas ke 1%, supaya dua atau tiga alamat tidak untung pada denda ini."""
    needed = 5_000
    for attackers in (2, 3):
        if attackers >= members:
            continue
        low, high = 0, 10_000  # gain(high) = 0, coverage 100% tidak memberi kredit
        while high - low > 1:
            mid = (low + high) // 2
            gain = solve(members, attackers, mid / 10_000, fine) - fair(members, attackers, mid / 10_000)
            if gain > 1e-7:
                low = mid
            else:
                high = mid
        needed = max(needed, high)
    return (needed + 99) // 100 * 100


def coverage_table():
    print("Coverage minimal per ukuran grup, denda 1 setoran (dipakai di Kocok.minCoverageBps)")
    for members in range(3, 21):
        print(f"{members:3} anggota: {min_coverage_bps(members):6} bps")


def xor_check(trials=20_000):
    """Memeriksa tabel dengan seed XOR sungguhan.

    Dengan XOR, hasil antar kombinasi alamat tidak selalu saling lepas (untuk 3 alamat, bit rendahnya berkaitan),
    jadi model di atas bisa meleset. Di sini penyerang memilih kombinasi terbaik dari hasil XOR yang sebenarnya.
    """
    rng = random.Random(20261101)
    print("Keuntungan tambahan pada tabel coverage dengan seed XOR, denda 1 setoran, dalam QUSDC")
    print("anggota alamat coverage  model     xor  +-galat")
    for members in range(3, 21):
        coverage = min_coverage_bps(members) / 10_000
        for attackers in (2, 3):
            if attackers >= members:
                continue
            base = fair(members, attackers, coverage)
            model = solve(members, attackers, coverage, C) - base
            mean, error = _simulate_xor(members, attackers, coverage, C, trials, rng)
            print(f"{members:7} {attackers:6} {coverage:8.0%} {model:6.2f} {mean - base:7.2f} {error:8.2f}")


def _simulate_xor(members, attackers, coverage, fine, trials, rng):
    @lru_cache(maxsize=None)
    def next_value(round_no, own, honest):
        if own == 0 or round_no > members:
            return 0.0
        return _round_value(round_no, own, honest)

    @lru_cache(maxsize=None)
    def _round_value(round_no, own, honest):
        if honest == 0:
            return credit(members, coverage, round_no) + next_value(round_no + 1, own - 1, 0)
        win = credit(members, coverage, round_no) + next_value(round_no + 1, own - 1, honest)
        lose = next_value(round_no + 1, own, honest - 1)
        options = [s for s in range(own + 1) for _ in range(comb(own, s))]
        total = 0.0
        for outcome in product((True, False), repeat=len(options)):
            probability = 1.0
            best = None
            for s, is_own in zip(options, outcome):
                p_own = s / (honest + s)
                probability *= p_own if is_own else 1 - p_own
                payoff = (win if is_own else lose) - fine_paid(fine, own, honest, s)
                best = payoff if best is None else max(best, payoff)
            total += probability * best
        return total

    results = []
    for _ in range(trials):
        own, honest, value = attackers, members - attackers, 0.0
        for round_no in range(1, members + 1):
            if own == 0:
                break
            if honest == 0:
                value += credit(members, coverage, round_no)
                own -= 1
                continue
            base = rng.getrandbits(256)
            hashes = [rng.getrandbits(256) for _ in range(own)]
            win = credit(members, coverage, round_no) + next_value(round_no + 1, own - 1, honest)
            lose = next_value(round_no + 1, own, honest - 1)
            best, best_won, best_fine = None, False, 0.0
            for mask in range(1 << own):
                seed, opened = base, 0
                for i in range(own):
                    if mask >> i & 1:
                        seed ^= hashes[i]
                        opened += 1
                is_own = seed % (honest + opened) >= honest
                paid = fine_paid(fine, own, honest, opened)
                payoff = (win if is_own else lose) - paid
                if best is None or payoff > best:
                    best, best_won, best_fine = payoff, is_own, paid
            value -= best_fine
            if best_won:
                value += credit(members, coverage, round_no)
                own -= 1
            else:
                honest -= 1
        results.append(value)
    mean = sum(results) / trials
    variance = sum((r - mean) ** 2 for r in results) / (trials - 1)
    return mean, 2 * (variance / trials) ** 0.5


def main():
    if "--tabel" in sys.argv:
        coverage_table()
        return
    if "--xor" in sys.argv:
        xor_check()
        return
    fines_pct = (0, 10, 25, 50, 100)
    print("Keuntungan tambahan penyerang per siklus, dalam QUSDC (setoran 100, jaminan 100)")
    print("Keuntungan tambahan = hasil memilih kombinasi - hasil kalau semua alamat dibuka")
    print()
    header = "anggota alamat coverage  adil | " + " ".join(f"denda {f:>3}%" for f in fines_pct) + " | titik impas"
    print(header)
    print("-" * len(header))
    for members, attackers in ((5, 2), (5, 3), (10, 2), (20, 2)):
        for coverage in (1.0, 0.8, 0.6, 0.5):
            base = fair(members, attackers, coverage)
            gains = [solve(members, attackers, coverage, pct / 100 * C) - base for pct in fines_pct]
            impas = break_even(members, attackers, coverage)
            cells = " ".join(f"{g:9.1f}" for g in gains)
            print(f"{members:7} {attackers:6} {coverage:8.0%} {base:5.0f} | {cells} | {impas / C:8.1%} setoran")
        print()


if __name__ == "__main__":
    main()
