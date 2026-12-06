"use client";

/**
 * MusicPlayer
 * -----------------------------------------
 * Pemutar musik sederhana untuk folder /public/tracks:
 * - Genre: chill, jazzy, sleepy (masing-masing 30 track)
 * - Kontrol: Play/Pause, Prev/Next, Seek, Volume, Shuffle, Repeat
 * - Pilih genre (filter daftar lagu)
 * - SFX singkat saat ganti lagu (menggunakan /public/effects/keyboard.mp3)
 *
 * Catatan:
 * - Variabel & pesan dalam Bahasa Indonesia.
 * - CSS dipisahkan di src/app/styles/MusicPlayer.css
 * - Logika murni (daftar lagu, validasi genre, indeks) ada di lib/musik.js
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "../../styles/MusicPlayer.css";
import { useToast } from "../ui/useToast";
import IkonPixel from "../ui/IkonPixel";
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
} from "../../lib/musik";

// ---------- Utilitas format waktu (mm:ss) ----------
const formatDetik = (totalDetik) => {
  if (Number.isNaN(totalDetik) || totalDetik == null) return "00:00";
  const menit = Math.floor(totalDetik / 60);
  const detik = Math.floor(totalDetik % 60);
  const mm = menit < 10 ? `0${menit}` : `${menit}`;
  const ss = detik < 10 ? `0${detik}` : `${detik}`;
  return `${mm}:${ss}`;
};

export default function MusicPlayer({ namaWallpaper = "", onGantiWallpaper }) {
  const { toast } = useToast();
  // ---------- Refs & State utama ----------
  const refAudio = useRef(null);
  const refSfx = useRef(null); // efek klik singkat (bukan ambient loop)
  const refHandleBerikut = useRef(() => {});
  const refSfxTimeout = useRef(null);
  const refInginMain = useRef(false); // niat pemutaran, terbaca sinkron oleh efek
  const refGalatBeruntun = useRef(0);

  const [daftarLagu] = useState(() => bangunDaftarLagu());
  const [genreTerpilih, setGenreTerpilih] = useState(SEMUA);

  // Saring daftar lagu berdasarkan genre
  const daftarTersaring = useMemo(
    () => saringLagu(daftarLagu, genreTerpilih),
    [genreTerpilih, daftarLagu],
  );

  // Indeks lagu aktif (dalam daftar tersaring)
  const [indeksLagu, setIndeksLagu] = useState(0);

  const laguSaatIni = daftarTersaring[indeksLagu];

  // Kontrol pemutaran
  const [sedangMain, setSedangMainState] = useState(false);
  const [volumeMusik, setVolumeMusik] = useState(70); // 0 - 100
  const [waktuSaatIni, setWaktuSaatIni] = useState(0); // detik
  const [durasiDetik, setDurasiDetik] = useState(0); // detik
  const [acakAktif, setAcakAktif] = useState(false);
  const [ulangAktif, setUlangAktif] = useState(false);
  const [audioSiap, setAudioSiap] = useState(false);

  const setSedangMain = useCallback((nilai) => {
    refInginMain.current = nilai;
    setSedangMainState(nilai);
  }, []);

  // ---------- Persist beberapa setelan ke localStorage ----------
  useEffect(() => {
    try {
      const s = localStorage.getItem("mp_setelan");
      if (s) {
        const parsed = JSON.parse(s);
        if (typeof parsed.volumeMusik === "number")
          setVolumeMusik(parsed.volumeMusik);
        if (typeof parsed.acakAktif === "boolean")
          setAcakAktif(parsed.acakAktif);
        if (typeof parsed.ulangAktif === "boolean")
          setUlangAktif(parsed.ulangAktif);
        if (typeof parsed.genreTerpilih === "string")
          setGenreTerpilih(validasiGenre(parsed.genreTerpilih));
      }
    } catch (e) {
      console.warn("Gagal membaca setelan dari localStorage:", e);
      toast({
        title: "Could not load player settings",
        variant: "error",
      });
    }
  }, [toast]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "mp_setelan",
        JSON.stringify({ volumeMusik, acakAktif, ulangAktif, genreTerpilih }),
      );
    } catch (e) {
      console.warn("Gagal menyimpan setelan ke localStorage:", e);
    }
  }, [volumeMusik, acakAktif, ulangAktif, genreTerpilih]);

  // ---------- Sinkronisasi volume ke elemen audio ----------
  useEffect(() => {
    if (refAudio.current) {
      refAudio.current.volume = Math.min(Math.max(volumeMusik / 100, 0), 1);
    }
  }, [volumeMusik, laguSaatIni?.url]);

  // ---------- Event: metadata & timeupdate ----------
  const aturEventAudio = useCallback(() => {
    const el = refAudio.current;
    if (!el) return;

    const onLoadedMetadata = () => {
      setDurasiDetik(el.duration || 0);
      setWaktuSaatIni(0);
    };

    const onTimeUpdate = () => {
      setWaktuSaatIni(el.currentTime || 0);
    };

    const onPlaying = () => {
      refGalatBeruntun.current = 0;
    };

    const onEnded = () => {
      if (ulangAktif) {
        // ulangi lagu yang sama
        el.currentTime = 0;
        el.play().catch(() => {});
        return;
      }
      // pindah ke lagu berikutnya (via ref to avoid TDZ)
      try {
        refHandleBerikut.current();
      } catch {}
    };

    const onError = () => {
      if (!el.getAttribute("src")) return;
      refGalatBeruntun.current += 1;
      if (refGalatBeruntun.current >= BATAS_GALAT_BERUNTUN) {
        setSedangMain(false);
        toast({
          title: "Playback stopped",
          description: "Several tracks failed to load. Check your connection.",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Track failed to load",
        description: "Skipping to the next track.",
        variant: "error",
      });
      try {
        refHandleBerikut.current();
      } catch {}
    };

    el.addEventListener("loadedmetadata", onLoadedMetadata);
    el.addEventListener("timeupdate", onTimeUpdate);
    el.addEventListener("playing", onPlaying);
    el.addEventListener("ended", onEnded);
    el.addEventListener("error", onError);

    return () => {
      el.removeEventListener("loadedmetadata", onLoadedMetadata);
      el.removeEventListener("timeupdate", onTimeUpdate);
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("error", onError);
    };
  }, [toast, ulangAktif, setSedangMain]);

  useEffect(() => {
    return aturEventAudio();
  }, [aturEventAudio, laguSaatIni?.url]);

  // Satu jalur pemuatan: perubahan atribut src yang memuat lagu; di sini hanya
  // memulai pemutaran bila pengguna sedang memutar.
  useEffect(() => {
    const el = refAudio.current;
    if (!el || !audioSiap || !laguSaatIni?.url) return;

    setWaktuSaatIni(0);
    setDurasiDetik(0);

    if (!refInginMain.current) return;

    el.play().catch((galat) => {
      if (galatPlayDiabaikan(galat)) return;
      setSedangMain(false);
      toast({
        title: "Playback failed",
        description: "Press play to continue.",
        variant: "error",
      });
    });
  }, [audioSiap, laguSaatIni?.url, setSedangMain, toast]);

  // ---------- Kontrol dasar ----------
  const mainkanSfxSingkat = useCallback((durasiMs = 280) => {
    const el = refSfx.current;
    if (!el || !audioSiap) return;
    try {
      if (refSfxTimeout.current) {
        clearTimeout(refSfxTimeout.current);
      }
      el.currentTime = 0;
      el.volume = 0.35; // jangan terlalu keras
      el.play()
        .then(() => {
          refSfxTimeout.current = setTimeout(() => {
            try {
              el.pause();
            } catch {}
            refSfxTimeout.current = null;
          }, durasiMs);
        })
        .catch(() => {});
    } catch {}
  }, [audioSiap]);

  const handleToggleMain = useCallback(() => {
    const el = refAudio.current;
    if (!el) return;
    refGalatBeruntun.current = 0;

    if (!audioSiap) {
      setAudioSiap(true);
      setSedangMain(true);
      return;
    }

    if (sedangMain) {
      el.pause();
      setSedangMain(false);
    } else {
      setSedangMain(true);
      // Elemen yang sudah berstatus galat tidak memuat ulang sendiri.
      if (el.error) el.load();
      el.play().catch((galat) => {
        if (galatPlayDiabaikan(galat)) return;
        setSedangMain(false);
        toast({
          title: "Playback failed",
          description: "Press play to try again.",
          variant: "error",
        });
      });
    }
  }, [audioSiap, sedangMain, setSedangMain, toast]);

  const handleBerikut = useCallback(() => {
    mainkanSfxSingkat();
    setWaktuSaatIni(0);
    setDurasiDetik(0);

    setIndeksLagu((idx) =>
      hitungIndeksBerikut({
        indeks: idx,
        jumlah: daftarTersaring.length,
        acak: acakAktif,
      }),
    );
  }, [mainkanSfxSingkat, acakAktif, daftarTersaring.length]);

  // keep latest reference so audio events can call it without depending on
  // the function during initialization (prevents TDZ during SSR/dev).
  useEffect(() => {
    refHandleBerikut.current = handleBerikut;
  }, [handleBerikut]);

  const handleSebelumnya = useCallback(() => {
    mainkanSfxSingkat();
    setWaktuSaatIni(0);

    setIndeksLagu((idx) =>
      hitungIndeksSebelumnya({
        indeks: idx,
        jumlah: daftarTersaring.length,
        acak: acakAktif,
      }),
    );
  }, [mainkanSfxSingkat, acakAktif, daftarTersaring.length]);

  const handleUbahGenre = (e) => {
    setGenreTerpilih(validasiGenre(e.target.value));
    setIndeksLagu(0); // reset ke lagu pertama di genre terpilih
  };

  const handleSeek = (e) => {
    const el = refAudio.current;
    if (!el || durasiDetik <= 0) return;
    const persent = Number(e.target.value); // 0..100
    const targetDetik = (persent / 100) * durasiDetik;
    el.currentTime = targetDetik;
    setWaktuSaatIni(targetDetik);
  };

  const handleUbahVolume = (e) => {
    const v = Number(e.target.value); // 0..100
    setVolumeMusik(v);
  };

  const toggleAcak = () => setAcakAktif((v) => !v);
  const toggleUlang = () => setUlangAktif((v) => !v);

  // ---------- Keyboard shortcut ----------
  useEffect(() => {
    const onKey = (ev) => {
      if (ev.defaultPrevented) return;
      // hindari jika user mengetik di input
      const tag = (ev.target?.tagName || "").toLowerCase();
      if (
        ["input", "textarea", "select", "button"].includes(tag) ||
        ev.target?.isContentEditable
      )
        return;

      if (ev.code === "ArrowRight") {
        ev.preventDefault();
        handleBerikut();
      } else if (ev.code === "ArrowLeft") {
        ev.preventDefault();
        handleSebelumnya();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleBerikut, handleSebelumnya]);

  // ---------- Audio recovery after sleep/freeze ----------
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        // Tab kembali visible - coba resume audio jika seharusnya playing
        const el = refAudio.current;
        if (!el || !sedangMain) return;

        // Jika seharusnya playing tapi paused, coba resume (best-effort)
        if (el.paused) {
          el.play().catch((err) => {
            if (galatPlayDiabaikan(err)) return;
            console.warn(
              "[MusicPlayer] Auto-resume blocked by browser policy:",
              err?.message || err,
            );
            toast({
              title: "Music stopped",
              description: "Press play to continue.",
              variant: "error",
            });
          });
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [sedangMain, toast]);

  useEffect(() => {
    if (audioSiap) return;
    const aktifkanAudio = () => setAudioSiap(true);
    const events = ["pointerdown", "keydown", "touchstart"];
    events.forEach((eventName) =>
      window.addEventListener(eventName, aktifkanAudio, { once: true, passive: true }),
    );
    return () => {
      events.forEach((eventName) =>
        window.removeEventListener(eventName, aktifkanAudio),
      );
    };
  }, [audioSiap]);

  useEffect(() => {
    const audioNode = refAudio.current;
    const sfxNode = refSfx.current;
    return () => {
      if (refSfxTimeout.current) {
        clearTimeout(refSfxTimeout.current);
      }
      audioNode?.pause();
      sfxNode?.pause();
    };
  }, []);

  // Progress (0..100)
  const progressPersen = useMemo(() => {
    if (!durasiDetik || durasiDetik <= 0) return 0;
    return Math.min(100, Math.max(0, (waktuSaatIni / durasiDetik) * 100));
  }, [waktuSaatIni, durasiDetik]);

  // Pastikan indeks tidak out-of-bounds ketika filter berubah
  useEffect(() => {
    if (indeksLagu >= daftarTersaring.length) {
      setIndeksLagu(0);
    }
  }, [daftarTersaring.length, indeksLagu]);

  return (
    <div className="Mp__bungkus">
      {/* Elemen audio utama */}
      <audio
        ref={refAudio}
        src={audioSiap ? laguSaatIni?.url : undefined}
        preload="none"
        aria-label="Music player"
      />

      {/* SFX singkat (diambil dari /public/effects). BUKAN ambient loop. */}
      <audio
        ref={refSfx}
        src={audioSiap ? "/effects/keyboard.mp3" : undefined}
        preload="none"
      />

      <div className="ui-panel Mp">
        {/* Judul & info lagu */}
        <div className="Mp__info">
          <div
            className="Mp__judul"
            title={laguSaatIni?.judul || "Untitled"}
          >
            {laguSaatIni?.judul || "Untitled"}
          </div>
          <div className="ui-label Mp__genre">
            {genreTerpilih === SEMUA ? "all genres" : genreTerpilih}
          </div>
        </div>

        {/* Progress */}
        <div className="Mp__progress">
          <span className="Mp__waktu">{formatDetik(waktuSaatIni)}</span>
          <input
            className="ui-slider Mp__slider Mp__slider--progress"
            style={{ "--isi": `${progressPersen}%` }}
            type="range"
            min="0"
            max="100"
            step="0.1"
            value={progressPersen}
            onChange={handleSeek}
            aria-label="Seek track position"
          />
          <span className="Mp__waktu">{formatDetik(durasiDetik)}</span>
        </div>

        {/* Kontrol utama */}
        <div className="Mp__kontrol">
          <button
            type="button"
            className="ui-tombol Mp__tombol"
            onClick={handleSebelumnya}
            aria-label="Previous track (←)"
          >
            <IkonPixel nama="sebelumnya" />
          </button>

          <button
            type="button"
            className="ui-tombol ui-tombol--utama Mp__tombol"
            onClick={handleToggleMain}
            aria-label={sedangMain ? "Pause music" : "Play music"}
          >
            <IkonPixel nama={sedangMain ? "jeda" : "putar"} />
          </button>

          <button
            type="button"
            className="ui-tombol Mp__tombol"
            onClick={handleBerikut}
            aria-label="Next track (→)"
          >
            <IkonPixel nama="berikutnya" />
          </button>
        </div>

        {/* Volume & opsi */}
        <div className="Mp__opsi">
          <div className="Mp__opsi-left">
            <button
              className="ui-tombol ui-tombol--kecil Mp__wallpaper-btn"
              onClick={onGantiWallpaper}
              type="button"
              aria-label="Change wallpaper"
              title="Change wallpaper"
            >
              {namaWallpaper}
            </button>
            <label className="ui-label Mp__label" htmlFor="volume-musik">
              volume {volumeMusik}%
            </label>
            <input
              id="volume-musik"
              className="ui-slider Mp__slider Mp__slider--volume"
              style={{ "--isi": `${volumeMusik}%` }}
              type="range"
              min="0"
              max="100"
              step="1"
              value={volumeMusik}
              onChange={handleUbahVolume}
              aria-label="Music volume"
            />
          </div>

          <div className="Mp__opsi-bar">
            <label className="ui-label Mp__label" htmlFor="pilih-genre">
              genre
            </label>
            <select
              id="pilih-genre"
              className="ui-input ui-input--kecil Mp__select"
              value={genreTerpilih}
              onChange={handleUbahGenre}
              aria-label="Choose genre"
            >
              <option value={SEMUA}>all</option>
              {daftarGenre.map((g) => (
                <option key={g.nama} value={g.nama}>
                  {g.nama}
                </option>
              ))}
            </select>

            <button
              className="ui-tombol ui-tombol--kecil Mp__chip"
              onClick={toggleAcak}
              aria-pressed={acakAktif}
              aria-label="Shuffle"
              type="button"
            >
              shuffle
            </button>

            <button
              className="ui-tombol ui-tombol--kecil Mp__chip"
              onClick={toggleUlang}
              aria-pressed={ulangAktif}
              aria-label="Repeat"
              type="button"
            >
              repeat
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
