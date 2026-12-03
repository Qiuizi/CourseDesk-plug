// src/xxt/shared/constants.ts
var DEFAULT_LOCATION = {
  locationText: "\u56DB\u5DDD\u5927\u5B66\u6C5F\u5B89\u6821\u533A",
  latitude: "30.5560",
  longitude: "103.9890"
};
var STORAGE_KEYS = {
  config: "xxt.config",
  logs: "xxt.logs",
  signedIds: "xxt.signedIds",
  notifiedWorkIds: "xxt.notifiedWorkIds",
  notifyThrottle: "xxt.notifyThrottle",
  lastRound: "xxt.lastRound",
  breaker: "xxt.breaker"
};
var LIMITS = {
  logRingSize: 500,
  notifyThrottleMs: 10 * 60 * 1e3,
  // 同类通知 10 分钟节流
  fetchTimeoutMs: 15e3,
  courseConcurrency: 3,
  courseJitterMs: [300, 800],
  breakerThreshold: 3,
  // 连续失败 3 轮熔断
  breakerCooldownMin: 30
};

// src/xxt/shared/config.ts
var DEFAULT_CONFIG = {
  killSwitch: false,
  autoSign: true,
  notifyHomework: true,
  pollMinutes: 2,
  relayUrl: "http://127.0.0.1:8788",
  webhookUrl: "",
  ...DEFAULT_LOCATION
};
async function getConfig() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.config);
  return { ...DEFAULT_CONFIG, ...stored[STORAGE_KEYS.config] || {} };
}
async function setConfig(patch) {
  const cur = await getConfig();
  const next = { ...cur, ...patch };
  await chrome.storage.local.set({ [STORAGE_KEYS.config]: next });
  return next;
}

// src/xxt/options/options.ts
var $ = (id) => document.getElementById(id);
var TILE_LAYERS = {
  // 高德栅格瓦片：国内访问快，无需 key（个人自用）
  amap: {
    url: "https://webrd0{1-4}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}",
    opts: { maxZoom: 18, attribution: "\xA9 \u9AD8\u5FB7\u5730\u56FE" }
  },
  // OSM：备选，海外/代理环境
  osm: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    opts: { maxZoom: 19, attribution: "\xA9 OpenStreetMap contributors" }
  }
};
function initMap() {
  const el = document.getElementById("map");
  if (!el || typeof L === "undefined") return;
  const lat = parseFloat($("latitude").value) || 30.556;
  const lng = parseFloat($("longitude").value) || 103.989;
  const map = L.map(el).setView([lat, lng], 15);
  let layer = L.tileLayer(TILE_LAYERS.amap.url, TILE_LAYERS.amap.opts).addTo(map);
  const marker = L.marker([lat, lng], { draggable: true, autoPan: true }).addTo(map);
  const sync = (la, ln) => {
    $("latitude").value = la.toFixed(6);
    $("longitude").value = ln.toFixed(6);
    $("coordReadout").textContent = `\u5DF2\u9009\u70B9\uFF1A${la.toFixed(6)}, ${ln.toFixed(6)}\uFF08\u70B9\u300C\u4FDD\u5B58\u300D\u540E\u751F\u6548\uFF09`;
  };
  map.on("click", (e) => {
    marker.setLatLng(e.latlng);
    sync(e.latlng.lat, e.latlng.lng);
  });
  marker.on("dragend", () => {
    const p = marker.getLatLng();
    sync(p.lat, p.lng);
  });
  $("tileSource").addEventListener("change", (e) => {
    const key = e.target.value;
    const t = TILE_LAYERS[key];
    if (!t) return;
    layer.remove();
    layer = L.tileLayer(t.url, t.opts).addTo(map);
  });
}
async function fill(cfg) {
  $("pollMinutes").value = String(cfg.pollMinutes);
  $("autoSign").checked = cfg.autoSign;
  $("notifyHomework").checked = cfg.notifyHomework;
  $("locationText").value = cfg.locationText;
  $("latitude").value = cfg.latitude;
  $("longitude").value = cfg.longitude;
  $("relayUrl").value = cfg.relayUrl;
  $("webhookUrl").value = cfg.webhookUrl;
}
async function save() {
  await setConfig({
    pollMinutes: Math.max(1, Math.min(60, parseInt($("pollMinutes").value, 10) || 2)),
    autoSign: $("autoSign").checked,
    notifyHomework: $("notifyHomework").checked,
    locationText: $("locationText").value.trim(),
    latitude: $("latitude").value.trim(),
    longitude: $("longitude").value.trim(),
    relayUrl: $("relayUrl").value.trim(),
    webhookUrl: $("webhookUrl").value.trim()
  });
  const el = $("xxt-saved");
  el.textContent = "\u5DF2\u4FDD\u5B58 \u2713";
  setTimeout(() => el.textContent = "", 2e3);
}
$("xxt-save").addEventListener("click", () => void save());
$("xxt-reset").addEventListener("click", async () => {
  await fill({ ...DEFAULT_CONFIG });
  await save();
});
initMap();
void getConfig().then(fill);
