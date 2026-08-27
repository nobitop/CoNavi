# 【Phase 3】詳細設計書：細かな自然言語制約ルート検索機能

## 1. 概要
本ドキュメントは、基本設計書（`docs/02_基本設計/phase3_basic_design.md`）に基づき、特定道路の指定・回避、右折回避（左折優先）、沿道施設寄り道（POI経由）などの複合制約ルート探索エンジン、道路網辞書、POI検索ロジック、型定義、およびプロンプト仕様を定義します。

---

## 2. データ構造・型定義の拡張（`src/types/navigation.ts`）

```typescript
/** 施設（POI）カテゴリ [対応要件: REQ-F304] */
export type PoiCategory = 'convenience' | 'gas_station' | 'cafe' | 'parking' | 'ev_charging';

/** 立ち寄り施設情報 [対応要件: REQ-F304] */
export interface PoiLocationPoint extends LocationPoint {
  category: PoiCategory;
  brandName?: string;     // 例: "セブン-イレブン", "ENEOS", "スターバックス"
  detourMinutes?: number; // 寄り道による推定増加時間
}

/** ルート制約条件 [対応要件: REQ-F305] */
export interface RouteConstraints {
  preferRoads?: string[];     // 経由したい道路名（例: ["山手通り"]）
  avoidRoads?: string[];      // 避けたい道路名（例: ["明治通り"]）
  avoidRightTurns?: boolean;  // 右折回避（左折優先）フラグ
  avoidTolls?: boolean;       // 有料道路回避（一般道優先）
  poiCategory?: PoiCategory;  // 立ち寄り施設カテゴリ
  poiName?: string;           // 具体的施設名（例: "コンビニ", "ガソリンスタンド"）
}

/** 制約適用統計・メトリクス [対応要件: REQ-F306] */
export interface ConstraintMetrics {
  originalRightTurns: number; // 通常ルートでの右折回数
  optimizedRightTurns: number;// 制約適用後の右折回数
  appliedPreferRoads: string[];
  appliedAvoidRoads: string[];
  attachedPoi?: PoiLocationPoint;
}

/** 制約付きルートデータ [対応要件: REQ-F306] */
export interface ConstrainedRouteData extends RouteData {
  constraints?: RouteConstraints;
  constraintMetrics?: ConstraintMetrics;
  appliedBadges?: string[];
}
```

---

## 3. サービスモジュール詳細仕様

### 3.1 `roadNetworkService.ts`（道路網辞書 & 経由点補間）[対応要件: REQ-F301, REQ-F302]
- **責務**: 主要幹線道路の座標アンカーポイントを保持し、指定道路を経由するウェイポイント、または特定道路を回避するための迂回ウェイポイントを算出。
- **登録主要道路データ**:
  1. **山手通り（都道317号）**: 初台・富ヶ谷・中目黒・大崎を結ぶ幹線
     - 座標アンカー: `初台付近 (35.6815, 139.6870)`, `富ヶ谷付近 (35.6635, 139.6885)`, `中目黒付近 (35.6440, 139.6980)`
  2. **明治通り（都道305号）**: 池袋・新宿・原宿・渋谷・恵比寿を結ぶ環状線
     - 座標アンカー: `原宿付近 (35.6702, 139.7027)`, `千駄ヶ谷付近 (35.6790, 139.7080)`
  3. **青山通り（国道246号）**: 三宅坂・赤坂・表参道・渋谷を結ぶ幹線
     - 座標アンカー: `表参道付近 (35.6652, 139.7123)`, `赤坂見附付近 (35.6770, 139.7360)`
  4. **甲州街道（国道20号）**: 皇居・四ツ谷・新宿・初台・明大前を結ぶ放射線
     - 座標アンカー: `初台付近 (35.6815, 139.6870)`, `新宿西口付近 (35.6900, 139.6970)`
  5. **外苑東通り（都道319号）**: 早稲田・四谷・六本木・麻布を結ぶ幹線
     - 座標アンカー: `六本木付近 (35.6630, 139.7320)`, `信濃町付近 (35.6800, 139.7200)`
- **関数シグネチャ**:
  ```typescript
  export function getRoadWaypoints(roadName: string, origin: Coordinates, dest: Coordinates): LocationPoint[]
  export function getBypassWaypoints(avoidRoadName: string, origin: Coordinates, dest: Coordinates): LocationPoint[]
  ```

### 3.2 `poiService.ts`（沿道施設寄り道検索）[対応要件: REQ-F304]
- **責務**: ルートの進行方向・中間地点から寄り道可能な最寄りの施設（コンビニ、ガソリンスタンド、カフェ等）を特定。
- **施設プリセット辞書**:
  - コンビニ: `セブン-イレブン 渋谷富ヶ谷店`, `ファミリーマート 新宿南口店`, `ローソン 六本木ヒルズ店`
  - ガソリンスタンド: `ENEOS Dr.Drive 代々木店`, `出光 新宿SS`, `昭和シェル 渋谷南SS`
  - カフェ: `スターバックス コーヒー 代々木公園店`, `ドトールコーヒー 新宿駅前店`
- **関数シグネチャ**:
  ```typescript
  export function findAlongRoutePoi(
    origin: Coordinates, 
    dest: Coordinates, 
    category: PoiCategory, 
    queryBrand?: string
  ): PoiLocationPoint | null
  ```

### 3.3 `constrainedRoutingService.ts`（制約付きルーティング解法）[対応要件: REQ-F301〜F304]
- **処理ステップ**:
  1. **ベースライン探索**: 出発地 → 目的地 の通常最短ルートを計算し、基準の所要時間および右折回数を計測。
  2. **道路指定（Prefer Roads）の適用**: 指定された道路（例: 山手通り）のアンカーポイントを経由地に挿入。
  3. **道路回避（Avoid Roads）の適用**: 回避対象道路（例: 明治通り）を迂回するバイパスアンカーポイントを挿入。
  4. **施設寄り道（POI）の適用**: ルート進行方向の中間付近にある最適POIを経由地に挿入。
  5. **右折回避（Avoid Right Turns）の適用**:
     - ステップ案内の `modifier`（`right`, `slight right`, `sharp right`）をカウント。
     - 左折優先（右折ペナルティ）を適用した候補ルートを生成し、右折回数が少ない方を採用。
  6. **バッジ & メトリクス生成**: 適用された制約（「🛡️ 右折回避」「🛣️ 山手通り経由」「🏪 コンビニ寄り道」等）のバッジ一覧を構築。

### 3.4 `llmService.ts`（複合制約抽出パーサー）[対応要件: REQ-F305, REQ-NF301]
- **正規表現 & LLMによる抽出ロジック**:
  - 右折回避: `/(右折.*(?:避|へら|なし|しない|きらい)|左折.*(?:優先|メイン|だけ))/` → `avoidRightTurns: true`
  - 特定道路経由: `/(山手通り|明治通り|青山通り|甲州街道|外苑東通り|環七|環八).*(?:経由|通って|使って|優先)/` → `preferRoads: [...]`
  - 特定道路回避: `/(明治通り|山手通り|青山通り|甲州街道).*(?:避けて|使わないで|通らないで|回避)/` → `avoidRoads: [...]`
  - 施設寄り道: `/(コンビニ|セブン|ファミマ|ローソン|ガソリンスタンド|GS|エネオス|カフェ|スタバ).*(?:寄って|立ち寄|経由|寄り道)/` → `poiCategory: '...'`

---

## 4. UIコンポーネント詳細仕様

### 4.1 `RouteInfoCard.tsx`（制約バッジ & メトリクス表示）[対応要件: REQ-F306, REQ-F303]
- **制約バッジ領域**:
  - `🛡️ 右折回避 (右折 4回 → 0回)`（エメラルド背景）
  - `🛣️ 山手通り経由`（シアン背景）
  - `🚫 明治通り回避`（アンバー背景）
  - `🏪 セブン-イレブン立ち寄り (+3分)`（バイオレット背景）
- **解説テキスト**:
  - 「右折を回避し、山手通りを経由してコンビニに立ち寄るルートを設定しました。」

### 4.2 `MapView.tsx`（POI立ち寄りピン & 道路描画）[対応要件: REQ-F304, REQ-NF303]
- **POIマーカー**:
  - `🏪 コンビニ`, `⛽ ガソリンスタンド`, `☕ カフェ` のアイコン付きカスタムピンを地図上に設置。
  - ピンをクリックすると施設名と立ち寄り時間バッジを表示。

### 4.3 `ChatPanel.tsx`（クイック制約チップ）[対応要件: REQ-F305]
- 入力欄上部にワンタップ制約チップを配置：
  - `[🛡️ 右折を避ける]`
  - `[🏪 近くのコンビニ]`
  - `[⛽ ガソリンスタンド]`
  - `[🛣️ 山手通り経由]`

---

## 5. Phase 3 実装・検証チェックリスト
1. [ ] `src/types/navigation.ts` に Phase 3 型定義を追加
2. [ ] `src/services/roadNetworkService.ts` の実装（道路網辞書 & 経由点補間）
3. [ ] `src/services/poiService.ts` の実装（沿道施設検索）
4. [ ] `src/services/constrainedRoutingService.ts` の実装（制約付きマルチパス探索 & 右折カウント）
5. [ ] `src/services/llmService.ts` の複合制約パーサー拡張
6. [ ] `src/components/RouteInfoCard.tsx` の制約バッジ・右折削減数表示対応
7. [ ] `src/components/MapView.tsx` のPOI立ち寄りピン描画対応
8. [ ] `src/components/ChatPanel.tsx` のクイック制約チップ追加
9. [ ] `src/App.tsx` への統合と制約適用ルート案内
10. [ ] 単体・統合テスト（`scripts/test_phase3.js`）およびビルド検証
