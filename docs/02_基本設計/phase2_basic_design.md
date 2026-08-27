# 【Phase 2】基本設計書：「いつものルート」管理・比較 & 理由説明機能

## 1. システム構成 & アーキテクチャ拡張

### 1.1 全体アーキテクチャ図（Phase 2 拡張）
```mermaid
graph TD
    subgraph Client ["フロントエンド (CoNavi PWA App)"]
        UI["UIレイヤー (App / Layout)"]
        MapComp["MapView (デュアルルート描画)\n[REQ-F205]"]
        ChatComp["ChatPanel (質問対話)\n[REQ-F207]"]
        CompareComp["RouteComparisonCard (比較解説パネル)\n[REQ-F206]"]
        TrafficSimComp["TrafficSimulatorModal (事象コントローラー)\n[REQ-F202]"]
        UsualListComp["UsualRoutesModal (登録管理UI)\n[REQ-F201]"]
    end

    subgraph ServiceLayer ["サービスレイヤー"]
        CustomRouteSvc["customRouteService (常用ルートDB)\n[REQ-F201, REQ-NF204]"]
        TrafficSvc["trafficService (交通事象シミュレータ)\n[REQ-F202]"]
        CompareSvc["routeComparisonService (差分比較)\n[REQ-F203]"]
        LLMExplainSvc["llmExplanationService (理由説明AI)\n[REQ-F204, REQ-NF202]"]
        RouteSvc["routingService (OSRM API)"]
        GeoSvc["geocodingService"]
    end

    UI --> CompareComp
    UI --> UsualListComp
    UI --> TrafficSimComp
    UI --> MapComp
    UI --> ChatComp

    CompareComp <--> CompareSvc
    CompareSvc --> CustomRouteSvc
    CompareSvc --> TrafficSvc
    CompareSvc --> RouteSvc
    CompareSvc --> LLMExplainSvc
```

---

## 2. 画面設計 & UIレイアウト拡張

### 2.1 デュアルルート比較マップ表示 [対応要件: REQ-F205, REQ-NF201]
- **推奨迂回ルート（Alternative Route）**:
  - 鮮やかなネオンシアン（`#00F0FF`）＋ 発光エフェクト（実線）。
- **いつものルート（Usual Route / 渋滞中）**:
  - 通常区間: 半透明のディープスレート（`rgba(148, 163, 184, 0.6)`、破線）
  - 渋滞・遅延発生区間: 鮮烈なネオンレッド / アンバー（`#EF4444` / `#F59E0B`、発光パルス付き）
- **交通事象アイコン**:
  - 事故地点: ⚠️「事故渋滞 +15分」の警告アイコンバッジ
  - 工事地点: 🚧「車線規制」のバッジ

### 2.2 ルート比較・理由説明パネル（`RouteComparisonCard`）[対応要件: REQ-F206, REQ-NF202]
- **配置**: 画面右上（スマホは上部）にフローティング表示。
- **構成要素**:
  1. **AI解説バナー**:
     - 「💡 **ルート変更の理由**: 本日は甲州街道（初台付近）で事故渋滞（+15分）が発生しているため、方南通り経由の迂回ルートをご案内します。」
  2. **メトリクス比較対比テーブル**:
     - 【いつもの道】所要時間: 45分（通常30分 + 15分遅延） / 12.0 km
     - 【推奨迂回道】所要時間: **37分（約8分短縮）** / 13.5 km
  3. **ルート選択トグル**:
     - 「推奨迂回ルートで案内開始（推奨）」
     - 「いつもの道で行く（渋滞覚悟）」

### 2.3 交通事象シミュレーターUI（デモ & 動作確認用）[対応要件: REQ-F202]
- 画面上部ヘッダーに「🚦 交通状況シミュレータ」ボタンを追加。
- プリセットの事故渋滞・工事規制をワンクリックで発生・解除できるコントロールパネル。

---

## 3. コンポーネント構成 & 責務マッピング

| コンポーネント / モジュール | 責務概要 | 対応要件ID |
|---|---|---|
| `src/services/customRouteService.ts` | ユーザーの常用ルートの保存・取得・更新・初期プリセット登録（IndexedDB/LocalStorage） | REQ-F201, REQ-NF204 |
| `src/services/trafficService.ts` | 道路上の事故・工事・自然渋滞の事象データ管理・遅延時間注入 | REQ-F202 |
| `src/services/routeComparisonService.ts` | 常用ルートと迂回ルートの時間・距離・遅延要因の差分解析 | REQ-F203 |
| `src/services/llmExplanationService.ts` | 差分メトリクスからドライバー向けの自然言語変更理由を生成（LLM + ルール） | REQ-F204, REQ-NF202 |
| `src/components/RouteComparisonCard.tsx` | 2ルートのメトリクス比較・AI理由説明文・選択ボタンの表示 | REQ-F206 |
| `src/components/TrafficSimulatorModal.tsx` | 交通事象の発生・解除を制御するシミュレータモーダル | REQ-F202 |
| `src/components/UsualRoutesModal.tsx` | 登録済み「いつものルート」の一覧表示・ワンタップ検索 | REQ-F201 |
| `src/components/MapView.tsx` (拡張) | 2系統ルート（迂回シアン実線 ＋ いつもの道赤破線）および渋滞アイコン重畳描画 | REQ-F205, REQ-NF201 |

---

## 4. データフロー & 処理シーケンス

```mermaid
sequenceDiagram
    autonumber
    actor Driver as ドライバー
    participant Chat as ChatPanel
    participant App as App (Controller)
    participant UsualSvc as customRouteService [REQ-F201]
    participant TrafficSvc as trafficService [REQ-F202]
    participant CompareSvc as routeComparisonService [REQ-F203]
    participant LLMSvc as llmExplanationService [REQ-F204]
    participant Map as MapView [REQ-F205]
    participant Card as RouteComparisonCard [REQ-F206]

    Driver->>Chat: 「いつもの通勤ルート（自宅〜会社）で案内して」
    Chat->>App: handleSendMessage(text)
    
    App->>UsualSvc: getUsualRoute("通勤ルート")
    UsualSvc-->>App: UsualRouteProfile (始点・終点・普段の経由道)
    
    App->>TrafficSvc: checkTrafficIncidents(usualRoute)
    TrafficSvc-->>App: [Incident: "甲州街道 事故渋滞 +15分"]
    
    App->>CompareSvc: compareWithAlternative(usualRoute, incidents)
    Note over CompareSvc: 1. 迂回ルートを探索 (OSRM)<br>2. 時間差・距離差を計算
    
    CompareSvc->>LLMSvc: generateExplanation(diffMetrics, incidents)
    LLMSvc-->>CompareSvc: 「甲州街道で事故渋滞が発生しているため、方南通り経由をご案内します（約8分短縮）」
    
    CompareSvc-->>App: ComparisonResult (usualRouteData, alternativeRouteData, explanation)
    
    App->>Map: drawDualRoutes(usualRoute, alternativeRoute, incidents)
    App->>Card: setComparison(ComparisonResult)
    App->>Chat: 「いつものルートで渋滞を検知したため、迂回ルートを提案します。」
```

---

## 5. データモデル定義（型定義）

```typescript
// 交通事象
export interface TrafficIncident {
  id: string;
  roadName: string;         // 例: "甲州街道"
  locationName: string;     // 例: "初台交差点付近"
  type: 'accident' | 'construction' | 'congestion' | 'closure';
  delaySeconds: number;     // 遅延時間 (例: 900秒 = 15分)
  description: string;      // 例: "事故による車線規制"
  lat: number;
  lng: number;
}

// 常用ルートプロファイル
export interface UsualRouteProfile {
  id: string;
  name: string;             // 例: "通勤ルート（自宅〜オフィス）"
  origin: LocationPoint;
  destination: LocationPoint;
  defaultWaypoints: LocationPoint[]; // 普段通る経由地
  normalDurationSeconds: number;
  normalDistanceMeters: number;
  primaryRoadNames: string[];        // 普段使う主要道路名
}

// ルート比較結果
export interface RouteComparisonResult {
  usualRoute: RouteData;              // 渋滞適用後のいつものルート
  usualRouteWithoutDelay: RouteData;  // 平常時のいつものルート
  recommendedRoute: RouteData;        // AI提案の最適迂回ルート
  incidents: TrafficIncident[];       // いつものルート上の遅延要因
  timeSavedSeconds: number;           // 短縮時間 (秒)
  distanceDiffMeters: number;         // 距離差 (m)
  explanation: string;                // 自然言語の理由説明文
  selectedRouteType: 'recommended' | 'usual';
}
```

---

## 6. 次のステップ
本基本設計書がユーザーによって承認された後、**Phase 2 詳細設計書（API仕様・差分解析アルゴリズム・プロンプト定義・コンポーネントProps設計）** の作成へ進みます。
