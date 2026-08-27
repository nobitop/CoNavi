import { Coordinates, PoiCategory, PoiLocationPoint } from '../types/navigation';

/**
 * 沿道施設（POI）寄り道検索サービス
 */

interface PoiRecord {
  name: string;
  category: PoiCategory;
  brandName: string;
  lat: number;
  lng: number;
  address: string;
}

// 都内主要幹線沿いのPOIデータ辞書
const POI_DATABASE: PoiRecord[] = [
  // コンビニ
  { name: 'セブン-イレブン 渋谷富ヶ谷店', category: 'convenience', brandName: 'セブン-イレブン', lat: 35.6640, lng: 139.6890, address: '東京都渋谷区富ヶ谷1-30' },
  { name: 'ファミリーマート 新宿南口店', category: 'convenience', brandName: 'ファミリーマート', lat: 35.6880, lng: 139.6990, address: '東京都新宿区西新宿1-18' },
  { name: 'ローソン 六本木ヒルズ店', category: 'convenience', brandName: 'ローソン', lat: 35.6600, lng: 139.7300, address: '東京都港区六本木6-10' },
  { name: 'セブン-イレブン 原宿駅前店', category: 'convenience', brandName: 'セブン-イレブン', lat: 35.6710, lng: 139.7030, address: '東京都渋谷区神宮前1-14' },
  { name: 'ファミリーマート 赤坂見附店', category: 'convenience', brandName: 'ファミリーマート', lat: 35.6760, lng: 139.7350, address: '東京都港区赤坂3-1' },

  // ガソリンスタンド
  { name: 'ENEOS Dr.Drive 代々木店', category: 'gas_station', brandName: 'ENEOS', lat: 35.6780, lng: 139.6950, address: '東京都渋谷区代々木3-28' },
  { name: '出光 新宿SS', category: 'gas_station', brandName: '出光', lat: 35.6920, lng: 139.6930, address: '東京都新宿区西新宿7-20' },
  { name: '昭和シェル 渋谷南SS', category: 'gas_station', brandName: '昭和シェル', lat: 35.6530, lng: 139.7040, address: '東京都渋谷区桜丘町20' },
  { name: 'ENEOS 東京駅八重洲SS', category: 'gas_station', brandName: 'ENEOS', lat: 35.6790, lng: 139.7710, address: '東京都中央区八重洲2-5' },

  // カフェ
  { name: 'スターバックス コーヒー 代々木公園店', category: 'cafe', brandName: 'スターバックス', lat: 35.6670, lng: 139.6910, address: '東京都渋谷区代々木5-68' },
  { name: 'ドトールコーヒー 新宿駅前店', category: 'cafe', brandName: 'ドトールコーヒー', lat: 35.6905, lng: 139.7010, address: '東京都新宿区新宿3-36' },
  { name: 'スターバックス コーヒー 六本木 蔦屋書店', category: 'cafe', brandName: 'スターバックス', lat: 35.6590, lng: 139.7315, address: '東京都港区六本木6-11' }
];

function distance(c1: Coordinates, c2: Coordinates): number {
  return Math.sqrt(Math.pow(c1.lat - c2.lat, 2) + Math.pow(c1.lng - c2.lng, 2));
}

/**
 * 出発地と目的地のルート中間付近にある最適POIを検索
 */
export function findAlongRoutePoi(
  origin: Coordinates,
  dest: Coordinates,
  category: PoiCategory = 'convenience',
  queryBrand?: string
): PoiLocationPoint | null {
  let list = POI_DATABASE.filter(p => p.category === category);

  if (queryBrand) {
    const brandMatched = list.filter(p => p.brandName.includes(queryBrand) || p.name.includes(queryBrand));
    if (brandMatched.length > 0) {
      list = brandMatched;
    }
  }

  if (list.length === 0) return null;

  // 出発地と目的地の中間地点に最も近い施設を選択
  const centerLat = (origin.lat + dest.lat) / 2;
  const centerLng = (origin.lng + dest.lng) / 2;
  const center = { lat: centerLat, lng: centerLng };

  const sorted = [...list].sort((a, b) => distance(a, center) - distance(b, center));
  const best = sorted[0];

  return {
    name: best.name,
    lat: best.lat,
    lng: best.lng,
    address: best.address,
    category: best.category,
    brandName: best.brandName,
    detourMinutes: 3 // 平均立ち寄り増加時間
  };
}
