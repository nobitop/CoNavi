import { TrafficIncident, RouteData, Coordinates } from '../types/navigation';

/**
 * 交通事象シミュレーションサービス
 * 道路上の事故、工事規制、渋滞の発生・解除およびルート遅延の判定
 */

// プリセット交通事象
const INITIAL_INCIDENTS: TrafficIncident[] = [
  {
    id: 'inc-meiji-accident',
    roadName: '明治通り',
    locationName: '原宿警察署前交差点付近',
    type: 'accident',
    delaySeconds: 840, // +14分遅延
    description: '乗用車の追突事故による右側車線規制',
    lat: 35.6702,
    lng: 139.7027,
    isActive: true
  },
  {
    id: 'inc-keihin-construction',
    roadName: '第一京浜（国道15号）',
    locationName: '品川〜大森間',
    type: 'construction',
    delaySeconds: 1080, // +18分遅延
    description: '深夜水道管工事の延長に伴う車線規制',
    lat: 35.5900,
    lng: 139.7340,
    isActive: true
  },
  {
    id: 'inc-koshu-congestion',
    roadName: '甲州街道（国道20号）',
    locationName: '初台交差点付近',
    type: 'congestion',
    delaySeconds: 900, // +15分遅延
    description: '首都高ランプ合流集中による大規模渋滞',
    lat: 35.6815,
    lng: 139.6870,
    isActive: false
  },
  {
    id: 'inc-aoyama-congestion',
    roadName: '青山通り（国道246号）',
    locationName: '表参道交差点付近',
    type: 'congestion',
    delaySeconds: 600, // +10分遅延
    description: '商業施設入庫待ち車両による混雑渋滞',
    lat: 35.6652,
    lng: 139.7123,
    isActive: false
  }
];

let currentIncidents: TrafficIncident[] = [...INITIAL_INCIDENTS];

export function getTrafficIncidents(): TrafficIncident[] {
  return currentIncidents;
}

export function toggleIncident(id: string, active: boolean): void {
  currentIncidents = currentIncidents.map(inc => 
    inc.id === id ? { ...inc, isActive: active } : inc
  );
}

export function resetIncidents(): void {
  currentIncidents = [...INITIAL_INCIDENTS];
}

// 2点間の距離（メートル）概算
function getDistanceMeters(c1: Coordinates, c2: Coordinates): number {
  const R = 6371000;
  const dLat = (c2.lat - c1.lat) * Math.PI / 180;
  const dLng = (c2.lng - c1.lng) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(c1.lat * Math.PI / 180) * Math.cos(c2.lat * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * 指定したルートがアクティブな交通事象を通過しているか判定
 */
export function checkRouteIncidents(route: RouteData, roadNames?: string[]): TrafficIncident[] {
  const activeList = currentIncidents.filter(inc => inc.isActive);
  const matched: TrafficIncident[] = [];

  for (const inc of activeList) {
    // 1. 道路名での一致判定
    if (roadNames && roadNames.some(rn => inc.roadName.includes(rn) || rn.includes(inc.roadName))) {
      matched.push(inc);
      continue;
    }

    // 2. ステップ案内内の道路名一致判定
    const hasRoadMatch = route.steps.some(step => 
      step.name.includes(inc.roadName) || inc.roadName.includes(step.name)
    );
    if (hasRoadMatch) {
      matched.push(inc);
      continue;
    }

    // 3. 座標近接判定（ルート座標のいずれかが事象地点から500m以内）
    const incidentCoords: Coordinates = { lat: inc.lat, lng: inc.lng };
    const isNearby = route.coordinates.some(coord => {
      const pCoords: Coordinates = { lat: coord[1], lng: coord[0] };
      return getDistanceMeters(pCoords, incidentCoords) < 600;
    });

    if (isNearby) {
      matched.push(inc);
    }
  }

  return matched;
}
