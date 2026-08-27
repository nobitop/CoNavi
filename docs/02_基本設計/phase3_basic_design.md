# 【Phase 3】基本設計書：細かな自然言語制約ルート検索機能

## 1. システム構成 & アーキテクチャ拡張

### 1.1 全体アーキテクチャ図（Phase 3 拡張）
```mermaid
graph TD
    subgraph Client ["フロントエンド (CoNavi PWA App)"]
        UI["UIレイヤー (App / Layout)"]
        MapComp["MapView (立ち寄りPOI・指定道路描画)\n[REQ-F301, REQ-F304]"]
        ChatComp["ChatPanel (制約チップ・対話入力)\n[REQ-F305]"]
        RouteCard["RouteInfoCard (制約バッジ・右折削減数)\n[REQ-F306]"]
    end

    subgraph ConstraintLayer ["制約ルーティング・エンジン"]
        LLMParser["llmService (複合制約抽出)\n[REQ-F305, REQ-NF301]"]
        ConstrainedRouter["constrainedRoutingService (制約解法)\n[REQ-F301, REQ-F302, REQ-F303]"]
        RoadDB["roadNetworkService (道路網辞書)\n[REQ-F301, REQ-F302]"]
        PoiSvc["poiService (沿道施設検索)\n[REQ-F304]"]
        BaseRouter["routingService (OSRM API)"]
        GeoSvc["geocodingService"]
    end

    UI --> ChatComp
    UI --> RouteCard
    UI --> MapComp

    ChatComp --> LLMParser
    LLMParser --> ConstrainedRouter
    ConstrainedRouter --> RoadDB
    ConstrainedRouter --> PoiSvc
    ConstrainedRouter --> BaseRouter
    ConstrainedRouter --> GeoSvc
    ConstrainedRouter --> RouteCard
    ConstrainedRouter --> MapComp
```

---

## 2. 画面設計 & UIレイアウト拡張

### 2.1 制約適用バッジ & 右折削減表示 [対応要件: REQ-F306, REQ-F303]
- `RouteInfoCard` に「制約適用バッジ」セクションを追加。
  - **右折回避バッジ**: `🛡️ 右折回避 (右折 4回 → 0回)`（エメラルドグリーン）
  - **特定道路経由バッジ**: `🛣️ 山手通り経由`（サイバーシアン）
  - **道路回避バッジ**: `🚫 明治通り回避`（アンバーオレンジ）
  - **立ち寄り施設バッジ**: `🏪 セブン-イレブン立ち寄り (+3分)`（バイオレット）

### 2.2 マップ上のPOI立ち寄りピン & 道路ハイライト [対応要件: REQ-F301, REQ-F304, REQ-NF303]
- 立ち寄り施設（POI）をルート上に専用アイコン（`🏪 コンビニ`, `⛽ ガソリンスタンド`, `☕ カフェ`）でピン留め。
- 指定された経由道路のセグメントを視覚的に強調表示。

### 2.3 クイック制約チップ（ChatPanel） [対応要件: REQ-F305]
- 入力欄の上に、よく使われる制約アクションチップを常設：
  - `[🛡️ 右折を避ける]` `[🏪 近くのコンビニ]` `[⛽ ガソリンスタンド]` `[🛣️ 山手通り経由]`

---

## 3. コンポーネント構成 & 責務マッピング

| コンポーネント / モジュール | 責務概要 | 対応要件ID |
|---|---|---|
| `src/services/roadNetworkService.ts` | 主要道路（山手通り、明治通り、青山通り、甲州街道等）の座標セグメント・経由点リポジトリ | REQ-F301, REQ-F302 |
| `src/services/poiService.ts` | ルート沿道にあるコンビニ・GS・カフェ等の検索と最近傍地点算出 | REQ-F304 |
| `src/services/constrainedRoutingService.ts` | 道路指定、道路回避、右折回避、POI挿入を統合した最適ルート探索 | REQ-F301, REQ-F302, REQ-F303, REQ-F304 |
| `src/services/llmService.ts` (拡張) | 「右折を避けて」「山手通り経由」「コンビニ寄って」等の複合制約抽出 | REQ-F305, REQ-NF301 |
| `src/components/RouteInfoCard.tsx` (拡張) | 制約適用バッジ、右折回数削減メトリクスの表示 | REQ-F306, REQ-F303 |
| `src/components/MapView.tsx` (拡張) | POI立ち寄りマーカー（🏪/⛽）、制約付きルートの描画 | REQ-F304, REQ-NF303 |

---

## 4. データフロー & 処理シーケンス

```mermaid
sequenceDiagram
    autonumber
    actor Driver as ドライバー
    participant Chat as ChatPanel
    participant LLM as llmService [REQ-F305]
    participant Router as constrainedRoutingService
    participant RoadDB as roadNetworkService [REQ-F301, REQ-F302]
    participant Poi as poiService [REQ-F304]
    participant OSRM as routingService
    participant UI as RouteInfoCard & MapView [REQ-F306]

    Driver->>Chat: 「渋谷から新宿まで、右折を避けて山手通り経由でコンビニに寄って」
    Chat->>LLM: parseRouteIntent(text)
    Note over LLM: 抽出結果:<br>origin: "渋谷", dest: "新宿"<br>constraints: { avoidRightTurns: true, preferRoads: ["山手通り"], poiCategory: "convenience" }
    
    LLM->>Router: findConstrainedRoute(origin, dest, constraints)
    
    Router->>RoadDB: getRoadWaypoints("山手通り", origin, dest)
    RoadDB-->>Router: [WayPoint: 山手通りセグメント]
    
    Router->>Poi: findAlongRoutePoi(origin, dest, "convenience")
    Poi-->>Router: [POI: "ファミリーマート 渋谷富ヶ谷店"]
    
    Router->>OSRM: calculateMultiStopRoute([Origin, POI, RoadWayPoint, Dest])
    OSRM-->>Router: Candidate Route
    
    Router->>Router: evaluateRightTurns(steps) -> 右折回数を最小化
    
    Router-->>UI: ConstrainedRouteData (Route + AppliedConstraints + RightTurnStats)
    UI-->>Driver: 地図上にルート & POIピン描画、制約バッジ表示、チャットで案内
```

---

## 5. データモデル定義（型定義）

```typescript
/** 施設（POI）カテゴリ [対応要件: REQ-F304] */
export type PoiCategory = 'convenience' | 'gas_station' | 'cafe' | 'parking' | 'ev_charging';

/** 立ち寄り施設情報 */
export interface PoiLocationPoint extends LocationPoint {
  category: PoiCategory;
  brandName?: string;     // 例: "セブン-イレブン", "ENEOS", "スターバックス"
  detourMinutes?: number; // 寄り道による増加時間
}

/** ルート制約条件 [対応要件: REQ-F305] */
export interface RouteConstraints {
  preferRoads?: string[];     // 経由したい道路名（例: ["山手通り"]）
  avoidRoads?: string[];      // 避けたい道路名（例: ["明治通り"]）
  avoidRightTurns?: boolean;  // 右折回避（左折優先）フラグ
  avoidTolls?: boolean;       // 有料道路回避（一般道優先）
  poiCategory?: PoiCategory;  // 立ち寄り施設カテゴリ
  poiName?: string;           // 具体的施設名（例: "ローソン"）
}

/** 制約適用統計・メトリクス [対応要件: REQ-F306] */
export interface ConstraintMetrics {
  originalRightTurns: number; // 通常ルートでの右折回数
  optimizedRightTurns: number;// 制約適用後の右折回数
  appliedPreferRoads: string[];
  appliedAvoidRoads: string[];
  attachedPoi?: PoiLocationPoint;
}

/** 制約付きルートデータ */
export interface ConstrainedRouteData extends RouteData {
  constraints?: RouteConstraints;
  constraintMetrics?: ConstraintMetrics;
  appliedBadges?: string[];
}
```

---

## 6. 次のステップ
本基本設計書がユーザーによって承認された後、**Phase 3 詳細設計書（道路網辞書データ・POI検索ロジック・右折ペナルティ最適化アルゴリズム・型定義・トレーサビリティ）** の作成へ進みます。
