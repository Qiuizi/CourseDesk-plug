import { DEFAULT_CONFIG } from '../shared/config';
import { getConfig, setConfig } from '../shared/config';
import type { Config } from '../shared/types';

// Leaflet 以全局 L 引入（options.html 里的 vendor script 标签）
declare const L: typeof import('leaflet');

const $ = (id: string) => document.getElementById(id) as HTMLInputElement;

/* ---------- 地图选点（Qiuizi 需求：可视化选点替代手填经纬度） ---------- */

const TILE_LAYERS: Record<string, { url: string; opts: L.TileLayerOptions }> = {
  // 高德栅格瓦片：国内访问快，无需 key（个人自用）
  amap: {
    url: 'https://webrd0{1-4}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
    opts: { maxZoom: 18, attribution: '© 高德地图' },
  },
  // OSM：备选，海外/代理环境
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    opts: { maxZoom: 19, attribution: '© OpenStreetMap contributors' },
  },
};

function initMap(): void {
  const el = document.getElementById('map');
  if (!el || typeof L === 'undefined') return;

  const lat = parseFloat($('latitude').value) || 30.556;
  const lng = parseFloat($('longitude').value) || 103.989;

  const map = L.map(el).setView([lat, lng], 15);
  let layer = L.tileLayer(TILE_LAYERS.amap.url, TILE_LAYERS.amap.opts).addTo(map);
  const marker = L.marker([lat, lng], { draggable: true, autoPan: true }).addTo(map);

  const sync = (la: number, ln: number): void => {
    $('latitude').value = la.toFixed(6);
    $('longitude').value = ln.toFixed(6);
    $('coordReadout').textContent = `已选点：${la.toFixed(6)}, ${ln.toFixed(6)}（点「保存」后生效）`;
  };

  map.on('click', (e: L.LeafletMouseEvent) => {
    marker.setLatLng(e.latlng);
    sync(e.latlng.lat, e.latlng.lng);
  });
  marker.on('dragend', () => {
    const p = marker.getLatLng();
    sync(p.lat, p.lng);
  });

  $('tileSource').addEventListener('change', (e) => {
    const key = (e.target as HTMLSelectElement).value;
    const t = TILE_LAYERS[key];
    if (!t) return;
    layer.remove();
    layer = L.tileLayer(t.url, t.opts).addTo(map);
  });
}

async function fill(cfg: Config): Promise<void> {
  $('pollMinutes').value = String(cfg.pollMinutes);
  $('autoSign').checked = cfg.autoSign;
  $('notifyHomework').checked = cfg.notifyHomework;
  $('locationText').value = cfg.locationText;
  $('latitude').value = cfg.latitude;
  $('longitude').value = cfg.longitude;
  $('relayUrl').value = cfg.relayUrl;
  $('webhookUrl').value = cfg.webhookUrl;
}

async function save(): Promise<void> {
  await setConfig({
    pollMinutes: Math.max(1, Math.min(60, parseInt($('pollMinutes').value, 10) || 2)),
    autoSign: $('autoSign').checked,
    notifyHomework: $('notifyHomework').checked,
    locationText: $('locationText').value.trim(),
    latitude: $('latitude').value.trim(),
    longitude: $('longitude').value.trim(),
    relayUrl: $('relayUrl').value.trim(),
    webhookUrl: $('webhookUrl').value.trim(),
  });
  const el = $('xxt-saved');
  el.textContent = '已保存 ✓';
  setTimeout(() => (el.textContent = ''), 2000);
}

$('xxt-save').addEventListener('click', () => void save());
$('xxt-reset').addEventListener('click', async () => {
  await fill({ ...DEFAULT_CONFIG });
  await save();
});

initMap();

void getConfig().then(fill);
