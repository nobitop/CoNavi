# 【Phase 2】詳細設計書：「いつものルート」管理・比較 & 理由説明機能

## 1. 概要
本ドキュメントは、基本設計書（`docs/02_基本設計/phase2_basic_design.md`）に基づき、「いつものルート」管理、交通事象シミュレータ、差分比較アナライザー、および変更理由の自然言語解説生成機能のモジュール詳細仕様・型定義・プロンプト設計を定義します。

---

## 2. データ構造・型定義の拡張（`src/types/navigation.ts`）

```typescript
/** 交通事象タイプ [対応要件: REQ-F202] */
export type TrafficIncidentType = 'accident' | 'construction' | 'congestion' | 'closure';

/** 交通事象データ */
export interface TrafficIncident {
  id: string;
  roadName: string;         // 対象道路名（例: "明治通り", "甲州街道"）
  locationName: string;     // 地点名（例: "原宿警察署前交差点付近"）
  type: TrafficIncidentType;
  delaySeconds: number;     // 発生遅延時間 (秒) (例: 720 = 12分)
  description: string;      // 説明（例: "追突事故による片側車線規制"）
  lat: number;
  lng: number;
  isActive: boolean;
}

/** 常用ルート（いつものルート）プロファイル [対応要件: REQ-F201] */
export interface UsualRouteProfile {
  id: string;
  name: string;             // 例: "通勤ルート（新宿〜渋谷）"
  origin: LocationPoint;
  destination: LocationPoint;
  defaultWaypoints: LocationPoint[]; // 普段通る経由地（例: 明治通り経由）
  primaryRoadNames: string[];        // 普段使う主要道路名
  normalDurationSeconds: number;
  normalDistanceMeters: number;
  tags?: string[];
}

/** ルート比較・解説結果 [対応要件: REQ-F203, REQ-F204] */
export interface RouteComparisonResult {
  usualProfile: UsualRouteProfile;
  usualRouteData: RouteData;         // 渋滞適用後のいつものルート
  usualRouteNormalData: RouteData;   // 平常時のいつものルート
  recommendedRouteData: RouteData;   // AI提案の最適迂回ルート
  activeIncidents: TrafficIncident[];// いつものルート上に発生した事象
  timeSavedSeconds: number;          // 迂回による短縮時間（秒）
  distanceDiffMeters: number;        // 迂回による距離差（m）
  explanationText: string;           // LLM生成の変更理由説明文
  selectedRouteType: 'recommended' | 'usual';
}
```

---

## 3. サービスモジュール詳細仕様

### 3.1 `customRouteService.ts`（常用ルート管理）[対応要件: REQ-F201, REQ-NF204]
- **責務**: LocalStorage / IndexedDB を用いた「いつものルート」の保存、取得、削除、マッチング。
- **関数シグネチャ**:
  ```typescript
  export function getUsualRoutes(): UsualRouteProfile[]
  export function saveUsualRoute(profile: UsualRouteProfile): void
  export function deleteUsualRoute(id: string): void
  export function findMatchingUsualRoute(originName: string, destName: string): UsualRouteProfile | null
  ```
- **初期プリセットデータ**:
  1. **新宿駅 〜 渋谷駅（明治通り経由）**:
     - 原宿・表参道エリアを通る定番通勤ルート
  2. **東京駅 〜 横浜赤レンガ倉庫（第一京浜・川崎経由）**:
     - 休日の定番ドライブコース
  3. **渋谷駅 〜 六本木ヒルズ（青山通り経由）**:
     - 都心ショートカットルート

### 3.2 `trafficService.ts`（交通事象シミュレータ）[対応要件: REQ-F202]
- **責務**: 交通事象（事故渋滞、工事規制等）の生成・保持・ルートとの衝突判定。
- **関数シグネチャ**:
  ```typescript
  export function getTrafficIncidents(): TrafficIncident[]
  export function toggleIncident(id: string, active: boolean): void
  export function checkRouteIncidents(route: RouteData): TrafficIncident[]
  ```
- **プリセット事象一覧**:
  - `inc-1`: **明治通り（原宿付近）** - 事故渋滞（遅延: +14分 / 840秒）
  - `inc-2`: **第一京浜（品川〜川崎付近）** - 工事車線規制（遅延: +18分 / 1080秒）
  - `inc-3`: **甲州街道（初台付近）** - 事故渋滞（遅延: +15分 / 900秒）
  - `inc-4`: **青山通り（表参道付近）** - 自然渋滞（遅延: +10分 / 600秒）

### 3.3 `routeComparisonService.ts`（差分比較アナライザー）[対応要件: REQ-F203]
- **関数シグネチャ**:
  ```typescript
  export async function compareRoutes(
    usualProfile: UsualRouteProfile,
    userQuery?: string
  ): Promise<RouteComparisonResult>
  ```
- **内部処理ステップ**:
  1. 常用ルート（`usualProfile`）の基本経路（平常時）を計算。
  2. `trafficService` でその経路上にあるアクティブな事象を照会。
  3. 事象が存在する場合、いつものルートの所要時間に遅延時間を加算（`usualRouteWithDelay`）。
  4. 事象の発生地点を避ける迂回ルート（`recommendedRoute`）を探索。
  5. 短縮時間 `timeSavedSeconds = usualDuration - recommendedDuration` を算出。
  6. `llmExplanationService` を呼び出して自然言語解説を生成。

### 3.4 `llmExplanationService.ts`（変更理由説明文生成）[対応要件: REQ-F204, REQ-NF202]
- **関数シグネチャ**:
  ```typescript
  export async function generateExplanation(
    usualProfile: UsualRouteProfile,
    incidents: TrafficIncident[],
    timeSavedSeconds: number,
    recommendedRoute: RouteData
  ): Promise<string>
  ```
- **プロンプト定義**:
  ```text
  あなたはカーナビゲーションの親切なAIアシスタントです。
  ユーザーの「いつものルート」と異なる迂回ルートを案内する理由を、ドライバーが運転中でも瞬時に理解できるよう、自然でわかりやすい日本語（2〜3文）で説明してください。
  
  入力情報:
  - いつものルート: {usualName} (主要道路: {roads})
  - 発生事象: {incidents} (例: 明治通りで事故渋滞 +14分)
  - 迂回ルートの主要道路: {altRoads}
  - 短縮時間: 約{savedMinutes}分短縮
  
  出力例:
  「本日はいつもの明治通り（原宿付近）で事故渋滞（+14分遅延）が発生しているため、山手通り経由の迂回ルートをご案内します。所要時間は約8分短縮されます。」
  ```
- **スマート・フォールバック生成器**:
  - APIキー未設定時でも、事象道路名・原因・短縮時間を自動補完した自然なテンプレート文章を即座に出力。

---

## 4. UIコンポーネント詳細仕様

### 4.1 `MapView.tsx`（デュアルルート描画拡張）[対応要件: REQ-F205, REQ-NF201]
- **レイヤー構成**:
  - **推奨迂回ルート**:
    - `alt-glow`: シアン発光（幅14px、opacity 0.45）
    - `alt-main`: ネオンシアン（`#00F0FF`、幅5px、実線）
  - **いつもの道（渋滞中）**:
    - `usual-glow`: アンバー/レッド発光（幅10px、opacity 0.35）
    - `usual-main`: ネオンレッド（`#EF4444`、幅4px、破線 `dasharray: [2, 2]`）
  - **事象マーカー**:
    - 事故（⚠️ 赤色バッジ）、工事（🚧 黄色バッジ）を地図上の座標にピン留め。

### 4.2 `RouteComparisonCard.tsx`（ルート比較・理由説明パネル）[対応要件: REQ-F206]
- **配置**: 画面右上（スマホは上部）
- **表示パーツ**:
  - **AI変更理由バナー**: 理由説明文（ハイライト表示）
  - **比較対比グリッド**:
    - 左列: **推奨ルート（AI迂回）** - 所要時間（大文字、緑/シアン）、距離
    - 右列: **いつもの道（渋滞）** - 所要時間（赤文字、遅延時間内訳）、距離
  - **切替アクション**:
    - 「推奨迂回ルートで案内開始（約〇分短縮）」
    - 「いつもの道を選択」

### 4.3 `TrafficSimulatorModal.tsx`（交通シミュレータ）[対応要件: REQ-F202]
- ヘッダーの「🚦 交通状況」ボタンから開くモーダル。
- 各事故・工事事象のON/OFFスイッチ、カスタム遅延時間の調整。

### 4.4 `UsualRoutesModal.tsx`（いつものルート一覧・登録）[対応要件: REQ-F201]
- ヘッダーの「⭐ いつものルート」ボタンから開くモーダル。
- 登録済みルートのワンクリック検索、新規ルートの登録。

---

## 5. Phase 2 実装・検証チェックリスト
1. [ ] `src/types/navigation.ts` に Phase 2 データ型定義を追加
2. [ ] `src/services/customRouteService.ts` の実装（プリセット & LocalStorage）
3. [ ] `src/services/trafficService.ts` の実装（交通事象シミュレーション）
4. [ ] `src/services/routeComparisonService.ts` の実装（差分解析）
5. [ ] `src/services/llmExplanationService.ts` の実装（理由説明AI）
6. [ ] `src/components/RouteComparisonCard.tsx` の実装
7. [ ] `src/components/TrafficSimulatorModal.tsx` の実装
8. [ ] `src/components/UsualRoutesModal.tsx` の実装
9. [ ] `src/components/MapView.tsx` のデュアルルート・事象ピン描画対応
10. [ ] `src/App.tsx` への統合と対話質問対応（「なんでこっちを通るの？」）
11. [ ] ビルドテストおよびブラウザE2E動作検証
