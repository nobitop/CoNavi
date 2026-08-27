import { LocationPoint, Coordinates } from '../types/navigation';

/**
 * 道路網辞書 & 経由点・回避アンカー算出サービス
 */

interface RoadAnchor {
  name: string;
  roadName: string;
  lat: number;
  lng: number;
}

// 都内主要幹線道路のアンカーポイント辞書
const ROAD_ANCHORS: RoadAnchor[] = [
  // 山手通り（都道317号）
  { name: '山手通り（初台付近）', roadName: '山手通り', lat: 35.6815, lng: 139.6870 },
  { name: '山手通り（富ヶ谷付近）', roadName: '山手通り', lat: 35.6635, lng: 139.6885 },
  { name: '山手通り（中目黒付近）', roadName: '山手通り', lat: 35.6440, lng: 139.6980 },
  { name: '山手通り（大崎付近）', roadName: '山手通り', lat: 35.6190, lng: 139.7280 },

  // 明治通り（都道305号）
  { name: '明治通り（原宿付近）', roadName: '明治通り', lat: 35.6702, lng: 139.7027 },
  { name: '明治通り（千駄ヶ谷付近）', roadName: '明治通り', lat: 35.6790, lng: 139.7080 },
  { name: '明治通り（恵比寿付近）', roadName: '明治通り', lat: 35.6465, lng: 139.7100 },

  // 青山通り（国道246号）
  { name: '青山通り（表参道付近）', roadName: '青山通り', lat: 35.6652, lng: 139.7123 },
  { name: '青山通り（赤坂見附付近）', roadName: '青山通り', lat: 35.6770, lng: 139.7360 },

  // 甲州街道（国道20号）
  { name: '甲州街道（新宿西口付近）', roadName: '甲州街道', lat: 35.6900, lng: 139.6970 },
  { name: '甲州街道（四ツ谷付近）', roadName: '甲州街道', lat: 35.6860, lng: 139.7300 },

  // 外苑東通り（都道319号）
  { name: '外苑東通り（六本木付近）', roadName: '外苑東通り', lat: 35.6630, lng: 139.7320 },
  { name: '外苑東通り（信濃町付近）', roadName: '外苑東通り', lat: 35.6800, lng: 139.7200 }
];

// 2点間の距離概算
function distance(c1: Coordinates, c2: Coordinates): number {
  return Math.sqrt(Math.pow(c1.lat - c2.lat, 2) + Math.pow(c1.lng - c2.lng, 2));
}

/**
 * 指定道路を経由するための最適アンカーポイントを取得
 */
export function getRoadWaypoints(
  roadName: string, 
  origin: Coordinates, 
  dest: Coordinates
): LocationPoint[] {
  const normRoad = roadName.replace(/通り$/, '').replace(/国道/, '');
  const matched = ROAD_ANCHORS.filter(a => a.roadName.includes(normRoad) || normRoad.includes(a.roadName));

  if (matched.length === 0) return [];

  // 出発地と目的地の中間付近にあるアンカーを選択
  const centerLat = (origin.lat + dest.lat) / 2;
  const centerLng = (origin.lng + dest.lng) / 2;
  const center = { lat: centerLat, lng: centerLng };

  const sorted = [...matched].sort((a, b) => distance(a, center) - distance(b, center));
  const best = sorted[0];

  return [{
    name: best.name,
    lat: best.lat,
    lng: best.lng,
    address: best.roadName
  }];
}

/**
 * 特定道路を回避するためのバイパスアンカーポイントを取得
 */
export function getBypassWaypoints(
  avoidRoadName: string, 
  origin: Coordinates, 
  dest: Coordinates
): LocationPoint[] {
  const normAvoid = avoidRoadName.replace(/通り$/, '');

  // 明治通りを回避する場合は山手通りをバイパスとして使用
  if (normAvoid.includes('明治')) {
    return getRoadWaypoints('山手通り', origin, dest);
  }
  // 山手通りを回避する場合は明治通りをバイパスとして使用
  if (normAvoid.includes('山手')) {
    return getRoadWaypoints('明治通り', origin, dest);
  }
  // 青山通りを回避する場合は外苑東通りや六本木通りを使用
  if (normAvoid.includes('青山')) {
    return getRoadWaypoints('外苑東通り', origin, dest);
  }

  return [];
}
