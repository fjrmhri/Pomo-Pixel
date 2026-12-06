// Logika murni pemutar musik (tanpa React) agar dapat diuji unit.

export const SEMUA = "semua";

export const daftarGenre = [
  { nama: "chill", pola: "chill_{i}.mp3", jumlah: 30 },
  { nama: "jazzy", pola: "jazzy_{i}.mp3", jumlah: 30 },
  { nama: "sleepy", pola: "sleepy_{i}.mp3", jumlah: 30 },
];

// Setelah sebanyak ini galat muat berturut-turut, pemutar berhenti.
export const BATAS_GALAT_BERUNTUN = 3;

export function bangunDaftarLagu(genre = daftarGenre) {
  const hasil = [];
  for (const g of genre) {
    for (let i = 1; i <= g.jumlah; i++) {
      hasil.push({
        judul: `${g.nama} ${i}`,
        url: `/tracks/${g.nama}/${g.pola.replace("{i}", i)}`,
        genre: g.nama,
      });
    }
  }
  return hasil;
}

// Nilai genre dari penyimpanan lokal tidak dipercaya: harus SEMUA atau nama genre yang ada.
export function validasiGenre(nilai, genre = daftarGenre) {
  if (nilai === SEMUA) return SEMUA;
  return genre.some((g) => g.nama === nilai) ? nilai : SEMUA;
}

export function saringLagu(daftarLagu, genreTerpilih) {
  if (genreTerpilih === SEMUA) return daftarLagu;
  return daftarLagu.filter((l) => l.genre === genreTerpilih);
}

function indeksAcak(indeks, jumlah, acakFn) {
  if (jumlah <= 1) return 0;
  let berikut = indeks;
  while (berikut === indeks) berikut = Math.floor(acakFn() * jumlah);
  return berikut;
}

export function hitungIndeksBerikut({
  indeks,
  jumlah,
  acak = false,
  acakFn = Math.random,
}) {
  if (!jumlah || jumlah <= 0) return 0;
  if (acak) return indeksAcak(indeks, jumlah, acakFn);
  return (indeks + 1) % jumlah;
}

export function hitungIndeksSebelumnya({
  indeks,
  jumlah,
  acak = false,
  acakFn = Math.random,
}) {
  if (!jumlah || jumlah <= 0) return 0;
  if (acak) return indeksAcak(indeks, jumlah, acakFn);
  return indeks - 1 < 0 ? jumlah - 1 : indeks - 1;
}

// Galat yang tidak boleh dianggap kegagalan pemutaran: pemuatan baru
// membatalkan play() sebelumnya (AbortError), dan galat sumber ditangani
// oleh event "error" pada elemen audio.
export function galatPlayDiabaikan(galat) {
  const nama = galat?.name;
  return nama === "AbortError" || nama === "NotSupportedError";
}
