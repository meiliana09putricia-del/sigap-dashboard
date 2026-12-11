// metrics.js — SEMUA PERHITUNGAN ANGKA dashboard ada di sini.
// Kalau mau ganti definisi "kehadiran", aturan warna peta, atau isi rekomendasi,
// edit file ini. (Ambang angkanya sendiri diatur di config.py -> DASHBOARD.)

const OPEN = 'Perlu tindak lanjut';
const isOpen = (i) => i.status_penanganan === OPEN;
const sameKec = (a, b) => SIGAP.normalize(a) === SIGAP.normalize(b);

// Personel yang lolos semua filter (dropdown, pencarian, klik peta)
SIGAP.filtered = function () {
  const { $ } = SIGAP;
  const kota = $('districtFilter').value;
  const sektor = $('sectorFilter').value;
  const shift = $('shiftFilter').value;
  const q = $('search').value.trim().toLowerCase();
  return SIGAP.all.filter((r) =>
    (!kota || r.kota === kota) &&
    (!sektor || r.sektor === sektor) &&
    (!shift || r.shift === shift) &&
    (!SIGAP.selectedKec || sameKec(r.kecamatan, SIGAP.selectedKec)) &&
    (!q || `${r.nama} ${r.lokasi_tugas} ${r.id_personel} ${r.kecamatan}`.toLowerCase().includes(q)),
  );
};

// Insiden yang relevan dengan kecamatan terpilih (kalau ada)
SIGAP.visibleIncidents = () =>
  SIGAP.incidents.filter((i) => !SIGAP.selectedKec || sameKec(i.kecamatan, SIGAP.selectedKec));

// DEFINISI KEHADIRAN: (Hadir + Terlambat) / (semua kecuali Libur)
// -> sama persis dengan 02_analysis.py, supaya angka dashboard = angka laporan statistik
SIGAP.isPresent = (r) => r.status_kehadiran === 'Hadir' || r.status_kehadiran === 'Terlambat';

SIGAP.getMetrics = function (rows) {
  const scheduled = rows.filter((r) => r.status_kehadiran !== 'Libur');
  const present = scheduled.filter(SIGAP.isPresent).length;
  return {
    scheduled,
    present,
    rate: scheduled.length ? present / scheduled.length : 0,
    warning: SIGAP.visibleIncidents().filter(isOpen).length,
  };
};

// Ringkasan satu kecamatan (dipakai peta & tooltip)
SIGAP.statusFor = function (kecName) {
  const rows = SIGAP.all.filter((r) => sameKec(r.kecamatan, kecName));
  const m = SIGAP.getMetrics(rows);
  return {
    rows,
    sched: m.scheduled,
    present: m.present,
    rate: m.rate,
    absent: m.scheduled.filter((r) => r.status_kehadiran === 'Tidak Hadir').length,
    alerts: SIGAP.incidents.filter((i) => sameKec(i.kecamatan, kecName) && isOpen(i)).length,
    posts: new Set(rows.map((r) => r.lokasi_tugas)).size,
  };
};

// ATURAN WARNA PETA — ambang dari config.py
SIGAP.levelFor = function (d) {
  const t = SIGAP.meta;
  if (!d.rows.length) return 'safe';
  if (d.alerts >= t.insiden_prioritas || d.rate < t.ambang_prioritas) return 'risk';
  if (d.alerts > 0 || d.rate < t.ambang_waspada) return 'warn';
  return 'safe';
};

// Rekomendasi otomatis (teks bawah kanan). Tambah aturan baru di sini.
SIGAP.decisions = function (rows) {
  const m = SIGAP.getMetrics(rows);
  const target = SIGAP.meta.target_kehadiran;
  const kritis = [...new Set(SIGAP.visibleIncidents()
    .filter((i) => i.tingkat_keparahan === 'Kritis' && isOpen(i))
    .map((i) => i.kecamatan))].slice(0, 2);
  const kta = rows.filter((r) => r.status_kta === 'Segera habis' || r.status_kta === 'Kedaluwarsa').length;
  return [
    {
      level: kritis.length ? 'red' : 'green',
      html: kritis.length
        ? `Verifikasi insiden prioritas di <b>${kritis.map(SIGAP.esc).join(' &amp; ')}</b> dengan koordinator wilayah.`
        : 'Tidak ada insiden kritis terbuka pada filter ini.',
    },
    {
      level: m.rate < target ? 'red' : 'green',
      html: m.rate < target
        ? `Kehadiran di bawah target ${target * 100}%: hubungi koordinator shift dan konfirmasi pos kosong.`
        : `Kehadiran terpantau di atas target ${target * 100}% pada cakupan terpilih.`,
    },
    { level: '', html: `<b>${SIGAP.fmt(kta)} KTA</b> segera habis/kedaluwarsa; jadwalkan verifikasi sertifikasi.` },
  ];
};
