// map.js — peta kecamatan (Leaflet + GeoJSON).

const MAP_COLOR = { safe: '#bbded3', warn: '#eed69b', risk: '#e2a19a', line: '#ffffff', selected: '#176b87' };
let map, geoLayer;

const featureName = (f) => f.properties?.name || f.properties?.NAMOBJ || f.properties?.kecamatan || '';

function tooltipHtml(name, d) {
  const { esc, fmt, pct } = SIGAP;
  const line = (label, value) => `<div class="line"><span>${label}</span><b>${value}</b></div>`;
  return `<div class="tooltip"><strong>${esc(name)}</strong>
    ${line('Hadir', `${fmt(d.present)} / ${fmt(d.sched.length)} · ${pct(d.rate)}`)}
    ${line('Pos tugas', fmt(d.posts))}
    ${line('Tidak hadir', `${fmt(d.absent)} personel`)}
    ${line('Insiden terbuka', fmt(d.alerts))}
    ${line('Total personel', fmt(d.rows.length))}</div>`;
}

function mapStyle(feature) {
  const name = featureName(feature);
  const selected = SIGAP.normalize(SIGAP.selectedKec) === SIGAP.normalize(name);
  return {
    color: selected ? MAP_COLOR.selected : MAP_COLOR.line,
    weight: selected ? 2.8 : 1.3,
    fillColor: MAP_COLOR[SIGAP.levelFor(SIGAP.statusFor(name))],
    fillOpacity: 0.84,
  };
}

function onEachFeature(feature, layer) {
  const name = featureName(feature);
  // Tooltip dihitung ulang setiap kali dibuka, jadi selalu ikut data simulasi terbaru
  layer.bindTooltip(() => tooltipHtml(name, SIGAP.statusFor(name)), { sticky: true, direction: 'top', opacity: 1 });
  layer.on({
    mouseover: (e) => { e.target.setStyle({ weight: 2, color: MAP_COLOR.selected, fillOpacity: 0.97 }); e.target.bringToFront(); },
    mouseout: (e) => geoLayer && geoLayer.resetStyle(e.target),
    click: (e) => {
      const same = SIGAP.normalize(SIGAP.selectedKec) === SIGAP.normalize(name);
      SIGAP.selectedKec = same ? '' : name;
      SIGAP.$('mapStatus').textContent = SIGAP.selectedKec
        ? `Filter peta: ${SIGAP.selectedKec} · klik ulang untuk hapus`
        : 'Pilih wilayah untuk melihat detail';
      SIGAP.$('districtFilter').value = '';
      SIGAP.render();
      map.closeTooltip(e.target.getTooltip());
    },
  });
}

SIGAP.updateMapStyles = () => geoLayer && geoLayer.setStyle(mapStyle);

SIGAP.initMap = function (geo) {
  const { $ } = SIGAP;
  if (!window.L) { $('mapLoading').textContent = 'Peta tidak dapat dimuat: pustaka peta (internet) tidak tersedia.'; return; }
  if (!geo?.features?.length) { $('mapLoading').textContent = 'Data batas kecamatan tidak ada di dashboard-data.js.'; return; }

  map = L.map('map', { zoomControl: true, scrollWheelZoom: false, preferCanvas: true });
  map.attributionControl.setPrefix('');
  geoLayer = L.geoJSON(geo, { style: mapStyle, onEachFeature }).addTo(map);
  map.fitBounds(geoLayer.getBounds(), { padding: [8, 8] });
  $('mapLoading').remove();
  $('mapStatus').textContent = 'Pilih wilayah untuk melihat detail';
};
