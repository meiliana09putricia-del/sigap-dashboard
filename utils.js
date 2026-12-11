// utils.js — fungsi kecil yang dipakai di semua file lain.
// Semua kode dashboard disimpan di satu objek global: window.SIGAP

window.SIGAP = {
  // STATE (data yang sedang aktif di layar)
  all: [],          // semua personel (dari dashboard-data.js)
  incidents: [],    // semua insiden
  meta: {},         // tanggal + ambang dari config.py
  selectedKec: '',  // kecamatan yang diklik di peta ('' = tidak ada)
  paused: false,    // simulasi dijeda?
};

SIGAP.$ = (id) => document.getElementById(id);
SIGAP.fmt = (n) => Number(n || 0).toLocaleString('id-ID');
SIGAP.pct = (x) => `${(x * 100).toFixed(1)}%`;

// Mencegah teks data dibaca sebagai HTML (keamanan)
SIGAP.esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// "Kep. Seribu" vs "KEP. SERIBU" vs "Kep. Séribu" -> dianggap sama
SIGAP.normalize = (s) =>
  String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

let toastTimer;
SIGAP.toast = (msg) => {
  const el = SIGAP.$('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
};

SIGAP.formatTanggal = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
