import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  BATAS_GALAT_BERUNTUN,
  SEMUA,
  bangunDaftarLagu,
  daftarGenre,
  galatPlayDiabaikan,
  hitungIndeksBerikut,
  hitungIndeksSebelumnya,
  saringLagu,
  validasiGenre,
} from "../musik.js";

describe("bangunDaftarLagu", () => {
  const daftar = bangunDaftarLagu();

  test("memuat 30 lagu per genre dengan url sesuai struktur public/tracks", () => {
    assert.equal(daftar.length, 90);
    assert.deepEqual(daftar[0], {
      judul: "chill 1",
      url: "/tracks/chill/chill_1.mp3",
      genre: "chill",
    });
    assert.equal(daftar[89].url, "/tracks/sleepy/sleepy_30.mp3");
  });
});

describe("validasiGenre", () => {
  test("menerima SEMUA dan genre yang dikenal", () => {
    assert.equal(validasiGenre(SEMUA), SEMUA);
    for (const g of daftarGenre) assert.equal(validasiGenre(g.nama), g.nama);
  });

  test("nilai tidak dikenal, salah huruf, kosong, atau bukan string jatuh ke SEMUA", () => {
    for (const nilai of ["rock", "Chill", "all", "", null, undefined, 3, {}]) {
      assert.equal(validasiGenre(nilai), SEMUA);
    }
  });
});

describe("saringLagu", () => {
  const daftar = bangunDaftarLagu();

  test("SEMUA mengembalikan seluruh daftar, genre menyaring", () => {
    assert.equal(saringLagu(daftar, SEMUA).length, 90);
    const jazzy = saringLagu(daftar, "jazzy");
    assert.equal(jazzy.length, 30);
    assert.ok(jazzy.every((l) => l.genre === "jazzy"));
  });
});

describe("hitungIndeksBerikut dan hitungIndeksSebelumnya", () => {
  test("berurutan dan berputar", () => {
    assert.equal(hitungIndeksBerikut({ indeks: 0, jumlah: 3 }), 1);
    assert.equal(hitungIndeksBerikut({ indeks: 2, jumlah: 3 }), 0);
    assert.equal(hitungIndeksSebelumnya({ indeks: 1, jumlah: 3 }), 0);
    assert.equal(hitungIndeksSebelumnya({ indeks: 0, jumlah: 3 }), 2);
  });

  test("daftar kosong tidak menghasilkan NaN", () => {
    assert.equal(hitungIndeksBerikut({ indeks: 0, jumlah: 0 }), 0);
    assert.equal(hitungIndeksSebelumnya({ indeks: 0, jumlah: 0 }), 0);
  });

  test("acak tidak mengulang indeks yang sama dan aman untuk satu lagu", () => {
    const urutan = [0.01, 0.01, 0.9];
    let i = 0;
    const acakFn = () => urutan[i++];
    assert.equal(
      hitungIndeksBerikut({ indeks: 0, jumlah: 10, acak: true, acakFn }),
      9,
    );
    assert.equal(hitungIndeksBerikut({ indeks: 0, jumlah: 1, acak: true }), 0);
  });
});

describe("galatPlayDiabaikan", () => {
  test("AbortError dan NotSupportedError diabaikan, galat lain tidak", () => {
    assert.equal(galatPlayDiabaikan({ name: "AbortError" }), true);
    assert.equal(galatPlayDiabaikan({ name: "NotSupportedError" }), true);
    assert.equal(galatPlayDiabaikan({ name: "NotAllowedError" }), false);
    assert.equal(galatPlayDiabaikan(undefined), false);
  });

  test("batas galat beruntun positif", () => {
    assert.ok(BATAS_GALAT_BERUNTUN >= 2);
  });
});
