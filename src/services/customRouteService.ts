import { UsualRouteProfile, LocationPoint } from '../types/navigation';

/**
 * 「いつものルート（常用ルート）」管理サービス
 * ユーザーのプロファイル登録・取得・LocalStorage永続化
 */

const STORAGE_KEY = 'conavi_usual_routes_v1';

// 初期プリセット常用ルート
const DEFAULT_USUAL_ROUTES: UsualRouteProfile[] = [
  {
    id: 'usual-shinjuku-shibuya',
    name: '通勤ルート（新宿〜渋谷）',
    origin: { name: '新宿駅', lat: 35.689607, lng: 139.700571, address: '新宿駅' },
    destination: { name: '渋谷駅', lat: 35.658034, lng: 139.701636, address: '渋谷駅' },
    defaultWaypoints: [
      { name: '原宿（明治通り）', lat: 35.6702, lng: 139.7027, address: '明治通り' }
    ],
    primaryRoadNames: ['明治通り'],
    normalDurationSeconds: 780, // 通常 13分
    normalDistanceMeters: 4200, // 4.2km
    tags: ['通勤', '平日']
  },
  {
    id: 'usual-tokyo-yokohama',
    name: '定番ドライブ（東京駅〜横浜赤レンガ倉庫）',
    origin: { name: '東京駅', lat: 35.681236, lng: 139.767125, address: '東京駅' },
    destination: { name: '横浜赤レンガ倉庫', lat: 35.452671, lng: 139.642847, address: '横浜赤レンガ倉庫' },
    defaultWaypoints: [
      { name: '品川（第一京浜）', lat: 35.628471, lng: 139.738760, address: '国道15号 第一京浜' }
    ],
    primaryRoadNames: ['第一京浜', '国道15号'],
    normalDurationSeconds: 2700, // 通常 45分
    normalDistanceMeters: 33000,
    tags: ['休日', 'おでかけ']
  },
  {
    id: 'usual-shibuya-roppongi',
    name: '都心ショートカット（渋谷〜六本木ヒルズ）',
    origin: { name: '渋谷駅', lat: 35.658034, lng: 139.701636, address: '渋谷駅' },
    destination: { name: '六本木ヒルズ', lat: 35.660464, lng: 139.729249, address: '六本木ヒルズ' },
    defaultWaypoints: [
      { name: '表参道（青山通り）', lat: 35.6652, lng: 139.7123, address: '国道246号 青山通り' }
    ],
    primaryRoadNames: ['青山通り', '六本木通り'],
    normalDurationSeconds: 600, // 通常 10分
    normalDistanceMeters: 3200,
    tags: ['仕事', '買い物']
  }
];

export function getUsualRoutes(): UsualRouteProfile[] {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        return JSON.parse(data);
      }
      saveAllUsualRoutes(DEFAULT_USUAL_ROUTES);
    } catch (e) {
      console.warn('[CoNavi] Failed to access localStorage:', e);
    }
  }
  return DEFAULT_USUAL_ROUTES;
}

export function saveAllUsualRoutes(routes: UsualRouteProfile[]): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(routes));
    } catch (e) {
      console.warn('[CoNavi] Failed to save usual routes to storage:', e);
    }
  }
}

export function saveUsualRoute(profile: UsualRouteProfile): void {
  const routes = getUsualRoutes();
  const existingIdx = routes.findIndex(r => r.id === profile.id);
  if (existingIdx >= 0) {
    routes[existingIdx] = profile;
  } else {
    routes.push(profile);
  }
  saveAllUsualRoutes(routes);
}

export function deleteUsualRoute(id: string): void {
  const routes = getUsualRoutes().filter(r => r.id !== id);
  saveAllUsualRoutes(routes);
}

export function findMatchingUsualRoute(originName: string, destName: string): UsualRouteProfile | null {
  const routes = getUsualRoutes();
  const o = originName.replace(/駅$/, '').trim();
  const d = destName.replace(/駅$/, '').trim();

  return routes.find(r => {
    const ro = r.origin.name.replace(/駅$/, '').trim();
    const rd = r.destination.name.replace(/駅$/, '').trim();
    return (ro === o && rd === d) || r.name.includes(o) && r.name.includes(d);
  }) || null;
}
