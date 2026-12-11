// app.js — menggambar tampilan (render), menghubungkan tombol, dan simulasi.
// Alur: start() -> baca window.SIGAP_DATA -> render() -> setiap filter/klik/tick -> render() lagi

const { $, fmt, esc, pct } = SIGAP;
const SEVERITY_ORDER = { Kritis: 0, Waspada: 1, Informasi: 2 };
let incidentLimit = 8;

function renderKPIs(rows, m) {
  const open = SIGAP.incidents.filter((i) => i.status_penanganan === 'Perlu tindak lanjut');
  const openVisible = SIGAP.visibleIncidents().filter((i) => i.status_penanganan === 'Perlu tindak lanjut');
  $('kTotal').textContent = fmt(rows.length);
  $('kCoverage').textContent = `${fmt(new Set(rows.map((r) => r.lokasi_tugas)).size)} pos tugas terpantau`;
  $('kAttend').textContent = pct(m.rate);
  $('kAttendNote').textContent = `${fmt(m.present)} hadir dari ${fmt(m.scheduled.length)} terjadwal`;
  $('kWarning').textContent = fmt(m.warning);
  $('kWarningNote').textContent = SIGAP.selectedKec
    ? `${openVisible.length} peringatan di ${SIGAP.selectedKec}`
    : `${new Set(open.map((i) => i.kecamatan)).size} kecamatan perlu dicek`;
  $('kIncidents').textContent = fmt(SIGAP.incidents.length);
  $('kIncidentNote').textContent = `${fmt(open.length)} masih dalam proses`;
  $('openCount').textContent = fmt(open.length);
}

function renderIncidents() {
  const list = SIGAP.visibleIncidents().sort((a, b) => SEVERITY_ORDER[a.tingkat_keparahan] - SEVERITY_ORDER[b.tingkat_keparahan]);
  const cls = { Kritis: 'critical', Informasi: 'info', Waspada: '' };
  $('incidentList').innerHTML = list.slice(0, incidentLimit).map((i) => `
    <article class="incident ${cls[i.tingkat_keparahan]}">
      <div class="inc-title">${esc(i.jenis_insiden)}</div><span class="inc-status">${esc(i.tingkat_keparahan)}</span>
      <div class="inc-meta">${esc(i.kecamatan)} · ${esc(i.jam)} WIB · ${esc(i.id_insiden)}</div>
      <div class="inc-desc">${esc(i.kronologi_dummy)} <b>${esc(i.status_penanganan)}</b></div>
    </article>`).join('') || '<div class="empty">Tidak ada insiden untuk filter ini.</div>';
}

function renderShifts(rows) {
  const shifts = [...new Set(SIGAP.all.map((r) => r.shift))];
  $('shiftRows').innerHTML = shifts.map((name) => {
    const m = SIGAP.getMetrics(rows.filter((r) => r.shift === name));
    const cl = m.rate < SIGAP.meta.ambang_prioritas ? 'bad' : m.rate < SIGAP.meta.ambang_waspada ? 'low' : '';
    const val = Math.round(m.rate * 100);
    return `<div class="shift-row"><span class="shift-name">${esc(name.split(' ')[0])}</span>
      <div class="track" role="progressbar" aria-label="Kehadiran shift ${esc(name)}" aria-valuenow="${val}" aria-valuemin="0" aria-valuemax="100">
      <div class="fill ${cl}" style="width:${m.rate * 100}%"></div></div><span class="shift-count mono">${val}%</span></div>`;
  }).join('');
}

function renderSkills(rows) {
  const levels = ['Gada Pratama', 'Gada Madya', 'Gada Utama', 'Belum bersertifikat'];
  $('skillGrid').innerHTML = levels.map((l, i) =>
    `<span class="skill ${i === 3 ? 'exp' : ''}"><b>${fmt(rows.filter((r) => r.tingkat_pelatihan === l).length)}</b>${esc(l.replace('Gada ', ''))}</span>`).join('');
  $('certSummary').textContent = `${rows.filter((r) => r.status_kta === 'Kedaluwarsa').length} KTA perlu diperbarui`;
}

function renderDecisions(rows) {
  $('decisions').innerHTML = SIGAP.decisions(rows)
    .map((d) => `<div class="decision ${d.level}"><span class="pin"></span><span>${d.html}</span></div>`).join('');
}

SIGAP.render = function () {
  const rows = SIGAP.filtered();
  const m = SIGAP.getMetrics(rows);
  renderKPIs(rows, m);
  renderIncidents();
  renderShifts(rows);
  renderSkills(rows);
  renderDecisions(rows);
  SIGAP.updateMapStyles();
};

// ---- Simulasi "real-time": acak ulang beberapa status kehadiran ----
function tick() {
  if (SIGAP.paused) return;
  const avail = SIGAP.all.filter((r) => r.status_kehadiran !== 'Libur');
  for (let i = 0; i < 4; i++) {
    const r = avail[Math.floor(Math.random() * avail.length)];
    const roll = Math.random();
    r.status_kehadiran = roll < 0.82 ? 'Hadir' : roll < 0.94 ? 'Terlambat' : 'Tidak Hadir';
  }
  SIGAP.render();
}

function setPaused(p) {
  SIGAP.paused = p;
  $('pauseBtn').textContent = p ? 'Lanjutkan simulasi' : 'Jeda simulasi';
  $('pauseBtn').setAttribute('aria-pressed', String(p));
  $('liveText').textContent = p ? 'SIMULASI DIJEDA' : 'SIMULASI AKTIF';
  $('liveText').previousElementSibling.style.background = p ? '#d39b36' : '#65d6a7';
}

function wireEvents() {
  ['districtFilter', 'sectorFilter', 'shiftFilter'].forEach((id) => $(id).addEventListener('change', () => {
    if (id === 'districtFilter') SIGAP.selectedKec = '';
    $('mapStatus').textContent = 'Filter diperbarui · klik peta untuk detail kecamatan';
    SIGAP.render();
  }));
  $('search').addEventListener('input', SIGAP.render);
  $('pauseBtn').onclick = () => setPaused(!SIGAP.paused);
  $('showAllInc').onclick = () => {
    incidentLimit = incidentLimit === 8 ? Infinity : 8;
    $('showAllInc').textContent = incidentLimit === 8 ? 'Lihat semua' : 'Tampilkan ringkas';
    renderIncidents();
  };
  $('dailyCsv').onclick = SIGAP.exportDaily;
  $('peopleCsv').onclick = SIGAP.exportPeople;
  $('incidentCsv').onclick = SIGAP.exportIncidents;
  $('fullCsv').onclick = SIGAP.exportFull;
  $('summaryTxt').onclick = SIGAP.exportSummaryTxt;
  $('generatedDownload').addEventListener('click', (e) => {
    if (e.isTrusted) document.querySelector('.export-menu').removeAttribute('open');
  });
}

function fillOptions(id, values) {
  values.forEach((v) => $(id).add(new Option(v, v)));
}

function start() {
  const data = window.SIGAP_DATA;
  if (!data?.personel?.length) {
    $('incidentList').innerHTML = '<div class="empty">dashboard-data.js belum ada. Jalankan <code>python run_all.py</code> dulu.</div>';
    $('mapLoading').textContent = 'Data belum dibuat';
    return;
  }
  SIGAP.all = data.personel;
  SIGAP.incidents = data.insiden;
  SIGAP.meta = data.meta;

  $('dataDate').textContent = SIGAP.formatTanggal(SIGAP.meta.tanggal_data);
  $('pilotBadge').textContent = `PROTOTIPE · ${fmt(SIGAP.all.length)} DATA DUMMY`;
  fillOptions('districtFilter', [...new Set(SIGAP.all.map((r) => r.kota))].sort());
  fillOptions('sectorFilter', [...new Set(SIGAP.all.map((r) => r.sektor))].sort());
  fillOptions('shiftFilter', [...new Set(SIGAP.all.map((r) => r.shift))]);

  wireEvents();
  SIGAP.render();
  SIGAP.initMap(data.geo);

  if (SIGAP.meta.simulasi_aktif) setInterval(tick, SIGAP.meta.simulasi_detik * 1000);
  else { setPaused(true); $('pauseBtn').hidden = true; }
}

start();
