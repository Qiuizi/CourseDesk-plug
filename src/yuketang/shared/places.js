// 川大江安校区预设地点（位置模拟用）。
//
// 校区中心坐标来自 OpenStreetMap 节点「川大江安校区」(node 8242842887)：
//   30.5577439, 104.0047672
// 各建筑坐标为**估算值**（校园内相互距离约 100-400 米），仅用于快速选择；
// 需要精确到某栋楼门口时，用设置页的地图直接点选。
export const CAMPUS = {
  name: '四川大学江安校区',
  lat: 30.557744,
  lng: 104.004767,
  source: 'OpenStreetMap node 8242842887',
};

export const PRESET_PLACES = [
  { name: '第一教学楼 A 座', lat: 30.558300, lng: 104.003600 },
  { name: '第一教学楼 B 座', lat: 30.558100, lng: 104.004200 },
  { name: '第一教学楼 C 座', lat: 30.557900, lng: 104.004800 },
  { name: '第一教学楼 D 座', lat: 30.557700, lng: 104.005400 },
  { name: '综合楼 B 座', lat: 30.556800, lng: 104.005200 },
  { name: '综合楼 C 座', lat: 30.556600, lng: 104.004700 },
  { name: '一级楼', lat: 30.557400, lng: 104.006000 },
  { name: '二级楼', lat: 30.557000, lng: 104.006400 },
  { name: '文科楼', lat: 30.557600, lng: 104.007000 },
  { name: '图书馆', lat: 30.557500, lng: 104.004000 },
  { name: '体育馆', lat: 30.556900, lng: 104.003500 },
  { name: '游泳馆', lat: 30.556700, lng: 104.003300 },
  { name: '南门（川大路）', lat: 30.556200, lng: 104.005000 },
];

// Great-circle distance in metres (for sanity checks / UI hints).
export function distanceMeters(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function findPreset(name) {
  return PRESET_PLACES.find((p) => p.name === name) || null;
}
