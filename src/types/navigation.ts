/**
 * CoNavi Navigation Types (Phase 1, Phase 2, Phase 3 & Phase 4)
 */

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface LocationPoint {
  name: string;
  lat: number;
  lng: number;
  address?: string;
}

export type IntentType = 
  | 'route_search' 
  | 'usual_route' 
  | 'why_route' 
  | 'reroute' 
  | 'question' 
  | 'unknown';

/** Phase 3: 施設（POI）カテゴリ */
export type PoiCategory = 'convenience' | 'gas_station' | 'cafe' | 'parking' | 'ev_charging';

/** Phase 3: 立ち寄り施設情報 */
export interface PoiLocationPoint extends LocationPoint {
  category: PoiCategory;
  brandName?: string;     // 例: "セブン-イレブン", "ENEOS", "スターバックス"
  detourMinutes?: number; // 寄り道による推定増加時間
}

/** Phase 3: ルート制約条件 */
export interface RouteConstraints {
  preferRoads?: string[];     // 経由したい道路名（例: ["山手通り"]）
  avoidRoads?: string[];      // 避けたい道路名（例: ["明治通り"]）
  avoidRightTurns?: boolean;  // 右折回避（左折優先）フラグ
  avoidTolls?: boolean;       // 有料道路回避（一般道優先）
  poiCategory?: PoiCategory;  // 立ち寄り施設カテゴリ
  poiName?: string;           // 具体的施設名（例: "コンビニ", "ガソリンスタンド"）
}

/** Phase 3: 制約適用統計・メトリクス */
export interface ConstraintMetrics {
  originalRightTurns: number; // 通常ルートでの右折回数
  optimizedRightTurns: number;// 制約適用後の右折回数
  appliedPreferRoads: string[];
  appliedAvoidRoads: string[];
  attachedPoi?: PoiLocationPoint;
}

export interface ParsedRouteIntent {
  intent: IntentType;
  origin?: string;
  destination: string;
  waypoints?: string[];
  rawQuery: string;
  explanation?: string;
  targetUsualRouteId?: string;
  constraints?: RouteConstraints;
}

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  name: string;
  modifier?: string; // 'left' | 'right' | 'slight right' | 'slight left' | 'sharp right' | 'sharp left' | 'straight'
  type?: string;
}

export interface RouteData {
  id?: string;
  name?: string;
  origin: LocationPoint;
  destination: LocationPoint;
  waypoints: LocationPoint[];
  distanceMeters: number;
  durationSeconds: number;
  coordinates: [number, number][]; // [lng, lat] GeoJSON format
  steps: RouteStep[];
  formattedDuration: string;
  formattedDistance: string;
  estimatedArrivalTime: string;
  summary: string;
  isAlternative?: boolean;
  hasDelay?: boolean;
  delaySeconds?: number;
  constraints?: RouteConstraints;
  constraintMetrics?: ConstraintMetrics;
  appliedBadges?: string[];
}

export type ConstrainedRouteData = RouteData;

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: Date;
  status?: 'sending' | 'processing' | 'done' | 'error';
  suggestedActions?: string[];
  relatedRoute?: RouteData;
  relatedComparison?: RouteComparisonResult;
}

/** Phase 2: 交通事象タイプ */
export type TrafficIncidentType = 'accident' | 'construction' | 'congestion' | 'closure';

/** Phase 2: 交通事象データ */
export interface TrafficIncident {
  id: string;
  roadName: string;
  locationName: string;
  type: TrafficIncidentType;
  delaySeconds: number;
  description: string;
  lat: number;
  lng: number;
  isActive: boolean;
}

/** Phase 2: 常用ルート（いつものルート）プロファイル */
export interface UsualRouteProfile {
  id: string;
  name: string;
  origin: LocationPoint;
  destination: LocationPoint;
  defaultWaypoints: LocationPoint[];
  primaryRoadNames: string[];
  normalDurationSeconds: number;
  normalDistanceMeters: number;
  tags?: string[];
}

/** Phase 2: ルート比較・解説結果 */
export interface RouteComparisonResult {
  usualProfile: UsualRouteProfile;
  usualRouteData: RouteData;
  usualRouteNormalData: RouteData;
  recommendedRouteData: RouteData;
  activeIncidents: TrafficIncident[];
  timeSavedSeconds: number;
  distanceDiffMeters: number;
  explanationText: string;
  selectedRouteType: 'recommended' | 'usual';
}

/** Phase 4: 走行シミュレーション状態 */
export interface SimulationState {
  isActive: boolean;
  isPaused: boolean;
  speedMultiplier: number; // 1 | 2 | 5
  currentPosition: Coordinates;
  currentHeading: number;  // 進行方位角 (0〜360度)
  currentStepIndex: number;
  currentSpeedKmH: number; // 推定車速 (km/h)
  distanceToNextStepMeters: number;
  totalProgress: number;   // 0.0 〜 1.0 (全体の進行率)
}

/** Phase 4: 音声合成設定 */
export interface TtsSettings {
  isMuted: boolean;
  rate: number;
  pitch: number;
  volume: number;
}
