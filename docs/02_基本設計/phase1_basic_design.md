# 【Phase 1】基本設計書：基盤PWA・地図表示 & 自然言語ルート検索（MVP）

## 1. システム構成 & アーキテクチャ

### 1.1 技術選定（対応要件: REQ-F101, REQ-NF104）
- **言語 / ランタイム**: TypeScript / Node.js
- **フロントエンドフレームワーク**: React 18 / Vite
- **スタイリング**: Vanilla CSS（CSS Variables, グラスモフィズム, アニメーション）
- **地図描画**: MapLibre GL JS（OpenStreetMap / Carto Vector Tiles）
- **PWA**: `manifest.webmanifest`, Service Worker
- **外部API / エンジン**:
  - 自然言語パース: Gemini API（構造化JSON出力）+ ルールベースフォールバック
  - ジオコーディング: OpenStreetMap Nominatim API + ローカルランドマークキャッシュ
  - ルーティング: OSRM (Open Source Routing Machine) API

### 1.2 アーキテクチャ図 & モジュール対応
```mermaid
graph TD
    subgraph Client ["クライアント (CoNavi PWA App)"]
        UI["UIレイヤー (App / Layout)"]
        MapComp["MapView (MapLibre GL JS)\n[REQ-F102, REQ-F107]"]
        ChatComp["ChatPanel (対話UI)\n[REQ-F103]"]
        RouteComp["RouteInfoCard / StepList\n[REQ-F108]"]
        StateMgr["State Manager (React State / Context)"]
        
        UI --> MapComp
        UI --> ChatComp
        UI --> RouteComp
        ChatComp <--> StateMgr
        MapComp <--> StateMgr
        RouteComp <--> StateMgr
    end

    subgraph Services ["サービスレイヤー"]
        LLM["llmService (Gemini API Parser)\n[REQ-F104]"]
        Geo["geocodingService (Nominatim)\n[REQ-F105]"]
        Route["routingService (OSRM API)\n[REQ-F106]"]
    end

    StateMgr --> LLM
    StateMgr --> Geo
    StateMgr --> Route
```

---

## 2. 画面設計 & UIレイアウト（対応要件: REQ-NF101, REQ-NF102）

### 2.1 レイアウト構造
- **ベース画面**: 画面全体（100vw, 100vh）に MapLibre GL JS のベクターマップを描画。
- **車載ライクなフローティングUI**:
  - **上部ヘッダー**: アプリロゴ、現在地取得ボタン、ステータス表示
  - **左側/下部 チャットパネル**: 自然言語での対話入力、メッセージ履歴（展開/折りたたみ可能）
  - **右側/上部 ルート概要パネル**: 検索完了時にスライドイン。所要時間（大文字表示）、総距離、到着予想時刻、案内開始ボタンを表示。
  - **マップコントロール**: 拡大/縮小、現在地リセット、レイヤー切替。

### 2.2 デザインシステム（車載ダークUI）
- **背景カラー**: `#0B0F19`（ダークネイビー）、`#111827`（カード背景）
- **アクセントカラー**: `#00F0FF`（サイバーシアン）、`#6366F1`（インディゴ）、`#10B981`（エメラルド）
- **ルートライン**: ネオンシアン（`#00F0FF`）＋ 発光エフェクト
- **フォント**: Inter / Outfit / システムSans-serif

---

## 3. コンポーネント構成 & 責務マッピング

| コンポーネント / ファイル | 責務概要 | 対応要件ID |
|---|---|---|
| `src/App.tsx` | 全体レイアウト統合、グローバル状態管理、イベントハンドリング | REQ-NF101, REQ-NF102 |
| `src/components/MapView.tsx` | MapLibre地図描画、ルートポリライン描画、ピンマーカー制御、fitBounds | REQ-F102, REQ-F107 |
| `src/components/ChatPanel.tsx` | 対話メッセージ一覧表示、自然言語入力バー、クイックサジェスト | REQ-F103 |
| `src/components/RouteInfoCard.tsx` | 所要時間、総距離、到着予想時刻、経由地タグ表示 | REQ-F108 |
| `src/components/StepList.tsx` | 交差点案内・ターンバイターンステップのリスト表示 | REQ-F108 |
| `src/services/llmService.ts` | 自然言語テキストから出発地・目的地・経由地をJSON抽出 | REQ-F104 |
| `src/services/geocodingService.ts` | 地名・施設名から緯度経度座標への変換 | REQ-F105 |
| `src/services/routingService.ts` | OSRM APIを利用した自動車ルート・距離・所要時間・ステップ探索 | REQ-F106 |
| `manifest.webmanifest` / `sw.js` | PWAインストール対応・アセットキャッシュ | REQ-F101, REQ-NF104 |

---

## 4. データフロー & 処理シーケンス

```mermaid
sequenceDiagram
    autonumber
    actor Driver as ドライバー
    participant Chat as ChatPanel [REQ-F103]
    participant App as App (Controller)
    participant LLM as llmService [REQ-F104]
    participant Geo as geocodingService [REQ-F105]
    participant Route as routingService [REQ-F106]
    participant Map as MapView [REQ-F102, REQ-F107]
    participant Info as RouteInfoCard [REQ-F108]

    Driver->>Chat: 「東京駅から横浜赤レンガ倉庫まで、川崎経由」
    Chat->>App: handleSendMessage(text)
    App->>Chat: ユーザー発話追加 & 「ルートを探索中...」ステータス表示
    
    App->>LLM: parseRouteIntent(text)
    LLM-->>App: { origin: "東京駅", destination: "横浜赤レンガ倉庫", waypoints: ["川崎"] }
    
    App->>Geo: 座標解決 (東京駅, 川崎, 横浜赤レンガ倉庫)
    Geo-->>App: [{lat, lon}, {lat, lon}, {lat, lon}]
    
    App->>Route: fetchDrivingRoute(coordinates)
    Route-->>App: RouteData (geometry, distance, duration, steps)
    
    App->>Map: drawRoute(geometry, waypoints)
    App->>Info: setRouteInfo(RouteData)
    App->>Chat: 「ルートが見つかりました（所要時間: 約45分）」
```

---

## 5. 基本データモデル

```typescript
// 地点情報
export interface LocationPoint {
  name: string;
  lat: number;
  lng: number;
}

// 自然言語パース結果
export interface ParsedRouteIntent {
  origin?: string;
  destination: string;
  waypoints?: string[];
  intent: 'route_search' | 'reroute' | 'question' | 'unknown';
}

// ターンバイターン案内ステップ
export interface RouteStep {
  instruction: string;
  distance: number;
  duration: number;
  name: string;
}

// ルート探索結果
export interface RouteData {
  origin: LocationPoint;
  destination: LocationPoint;
  waypoints: LocationPoint[];
  distanceMeters: number;
  durationSeconds: number;
  coordinates: [number, number][]; // [lng, lat]
  steps: RouteStep[];
}
```
