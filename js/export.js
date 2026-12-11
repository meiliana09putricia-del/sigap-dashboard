// export.js — tombol "Unduh laporan" (Excel / PDF / CSV) dan "Unduh ringkasan".

const PERSONEL_HEADERS = ['id_personel', 'nama', 'jenis_kelamin', 'umur', 'kota', 'kecamatan', 'sektor',
  'lokasi_tugas', 'tingkat_pelatihan', 'latar_belakang', 'status_kta', 'kta_berlaku_hingga', 'shift',
  'status_kehadiran', 'jam_masuk', 'tanggal_data']; // NIK sengaja tidak diekspor (data pribadi)

const INSIDEN_HEADERS = ['id_insiden', 'tanggal', 'jam', 'kecamatan', 'jenis_insiden', 'tingkat_keparahan',
  'status_penanganan', 'kronologi_dummy', 'id_personel_terkait'];

const csvCell = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const cakupan = () => SIGAP.selectedKec || SIGAP.$('districtFilter').value || 'DKI Jakarta';
let currentUrl = null;

function saveBlob(filename, blob) {
  const link = SIGAP.$('generatedDownload');
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = URL.createObjectURL(blob);
  link.href = currentUrl;
  link.download = filename;
  link.textContent = `Unduh file: ${filename}`;
  link.hidden = false;
  SIGAP.$('exportHelp').textContent = 'Jika unduhan otomatis tidak muncul, klik tombol biru di atas.';
  link.click();
  SIGAP.toast(`File siap: ${filename}`);
}

function toXlsx(headers, rows) {
  if (!window.XLSX) throw new Error('Pustaka Excel belum termuat');
  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows.map((r) => headers.map((h) => r[h] ?? ''))]);
  sheet['!cols'] = headers.map((h) => ({ wch: Math.min(32, Math.max(12, h.length + 2)) }));
  if (sheet['!ref']) sheet['!autofilter'] = { ref: sheet['!ref'] };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Laporan SIGAP');
  return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true })],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function toPdf(title, headers, rows) {
  const Pdf = window.jspdf?.jsPDF;
  if (!Pdf) throw new Error('Pustaka PDF belum termuat');
  const pdf = new Pdf({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  pdf.setFontSize(9);
  pdf.text(`SIGAP — ${title.replaceAll('-', ' ')}`, 8, 10);
  pdf.setFontSize(7);
  pdf.text(`Tanggal data: ${SIGAP.meta.tanggal_data} · Cakupan: ${cakupan()} · Baris: ${rows.length}`, 8, 14);
  pdf.autoTable({
    head: [headers], body: rows.map((r) => headers.map((h) => String(r[h] ?? ''))), startY: 18, theme: 'grid',
    styles: { fontSize: Math.max(4, 7 - Math.max(0, headers.length - 6) * 0.16), cellPadding: 1, overflow: 'linebreak' },
    headStyles: { fillColor: [16, 43, 70] }, margin: { left: 8, right: 8, top: 18, bottom: 8 },
    horizontalPageBreak: true, horizontalPageBreakRepeat: [0],
  });
  return pdf.output('blob');
}

function toCsv(headers, rows) {
  const text = '\uFEFF' + [headers.join(','), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\r\n');
  return new Blob([text], { type: 'text/csv;charset=utf-8' });
}

function download(base, rows, headers) {
  const format = SIGAP.$('exportFormat').value;
  try {
    const blob = format === 'xlsx' ? toXlsx(headers, rows) : format === 'pdf' ? toPdf(base, headers, rows) : toCsv(headers, rows);
    saveBlob(`${base}.${format}`, blob);
  } catch (err) {
    console.error('[SIGAP] Export gagal', err);
    SIGAP.toast(`Unduhan gagal: ${err.message}`);
  }
}

// ---- 4 jenis laporan ----
SIGAP.exportDaily = function () {
  const rows = SIGAP.filtered(), m = SIGAP.getMetrics(rows), inc = SIGAP.incidents;
  const count = (s) => rows.filter((r) => r.status_kehadiran === s).length;
  const summary = [{
    tanggal: SIGAP.meta.tanggal_data, area: cakupan(), total_personel: rows.length,
    personel_terjadwal: m.scheduled.length, hadir: m.present, terlambat: count('Terlambat'),
    tidak_hadir: count('Tidak Hadir'), libur: count('Libur'), persentase_kehadiran: SIGAP.pct(m.rate),
    insiden: inc.length, insiden_terbuka: inc.filter((i) => i.status_penanganan === 'Perlu tindak lanjut').length,
    kta_kedaluwarsa: rows.filter((r) => r.status_kta === 'Kedaluwarsa').length,
    kta_segera_habis: rows.filter((r) => r.status_kta === 'Segera habis').length,
  }];
  download(`sigap-laporan-harian-${SIGAP.meta.tanggal_data}`, summary, Object.keys(summary[0]));
};

SIGAP.exportPeople = function () {
  const rows = SIGAP.filtered();
  const q = SIGAP.$('search').value.trim().toLowerCase();
  const person = q ? rows.filter((r) => r.nama.toLowerCase() === q || r.id_personel.toLowerCase() === q) : [];
  const one = person.length === 1;
  download(one ? `sigap-personel-${person[0].id_personel}-${SIGAP.meta.tanggal_data}` : `sigap-personel-terfilter-${SIGAP.meta.tanggal_data}`,
    one ? person : rows, PERSONEL_HEADERS);
};

SIGAP.exportIncidents = () => download(`sigap-laporan-insiden-${SIGAP.meta.tanggal_data}`, SIGAP.incidents, INSIDEN_HEADERS);

SIGAP.exportFull = function () {
  const rows = SIGAP.filtered(), m = SIGAP.getMetrics(rows);
  const byKec = (r) => SIGAP.incidents.filter((i) => SIGAP.normalize(i.kecamatan) === SIGAP.normalize(r.kecamatan));
  const report = rows.map((r) => ({
    ...r, tanggal_laporan: SIGAP.meta.tanggal_data, cakupan_laporan: cakupan(),
    persentase_kehadiran_filter: SIGAP.pct(m.rate),
    insiden_terbuka_di_kecamatan: byKec(r).filter((i) => i.status_penanganan === 'Perlu tindak lanjut').length,
    insiden_terkait: byKec(r).map((i) => `${i.id_insiden} ${i.jenis_insiden} (${i.tingkat_keparahan})`).join(' | '),
  }));
  download(`sigap-laporan-lengkap-${SIGAP.meta.tanggal_data}`, report,
    [...PERSONEL_HEADERS, 'tanggal_laporan', 'cakupan_laporan', 'persentase_kehadiran_filter', 'insiden_terbuka_di_kecamatan', 'insiden_terkait']);
};

SIGAP.exportSummaryTxt = function () {
  const rows = SIGAP.filtered(), m = SIGAP.getMetrics(rows);
  const txt = [
    'SIGAP — RINGKASAN OPERASIONAL',
    `Tanggal data: ${SIGAP.meta.tanggal_data}`,
    `Cakupan: ${cakupan()}`,
    `Personel: ${rows.length}`,
    `Kehadiran: ${SIGAP.pct(m.rate)} (${m.present}/${m.scheduled.length} terjadwal)`,
    `Peringatan terbuka: ${m.warning}`,
    `Insiden terdata: ${SIGAP.incidents.length}`,
    '',
    'Catatan: data prototipe seluruhnya sintetis.',
  ].join('\n');
  saveBlob(`sigap-ringkasan-${SIGAP.meta.tanggal_data}.txt`, new Blob([txt], { type: 'text/plain;charset=utf-8' }));
};
