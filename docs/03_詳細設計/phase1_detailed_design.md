# 【Phase 1】詳細設計書：基盤PWA・地図表示 & 自然言語ルート検索（MVP）

## 1. 概要
本ドキュメントは、基本設計書（`docs/02_基本設計/phase1_basic_design.md`）に基づき、実装に必要な各モジュールの内部ロジック、関数シグネチャ、型定義、外部APIインターフェース、CSS変数仕様、およびPWA設定の詳細を定義します。

---

## 2. データ構造・型定義（`src/types/navigation.ts`）

```typescript
/** 地点座標 */
export interface Coordinates {
  lat: number;
  lng: number;
}

/** 地点情報（名前 + 座標） */
export interface LocationPoint {
  name: string;
  lat: number;
  lng: number;
  address?: string;
}

/** 自然言語パース結果（LLM抽出） [対応要件: REQ-F104] */
export interface ParsedRouteIntent {
  intent: 'route_search' | 'reroute' | 'question' | 'unknown';
  origin?: string;
  destination: string;
  waypoints?: string[];
  rawQuery: string;
}

/** ターンバイターン案内ステップ [対応要件: REQ-F108] */
export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  name: string; // 道路名（例: 国道1号, 首都高速）
}

/** 探索されたドライブルート情報 [対応要件: REQ-F106, REQ-F107, REQ-F108] */
export interface RouteData {
  origin: LocationPoint;
  destination: LocationPoint;
  waypoints: LocationPoint[];
  distanceMeters: number;     // 総距離 (m)
  durationSeconds: number;   // 所要時間 (s)
  coordinates: [number, number][]; // GeoJSON形式 [lng, lat] の配列
  steps: RouteStep[];
  formattedDuration: string;  // 例: "42分", "1時間15分"
  formattedDistance: string;  // 例: "18.5 km"
  estimatedArrivalTime: string; // 例: "18:45"
}

/** チャットメッセージ [対応要件: REQ-F103] */
export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: Date;
  status?: 'sending' | 'processing' | 'done' | 'error';
  suggestedActions?: string[];
}
```

---

## 3. サービスモジュール詳細仕様

### 3.1 `llmService.ts`（自然言語パースエンジン）[対応要件: REQ-F104]
- **関数シグネチャ**:
  ```typescript
  export async function parseRouteIntent(query: string, userLocationName?: string): Promise<ParsedRouteIntent>
  ```
- **内部ロジック**:
  1. Gemini API (`gemini-2.5-flash` / `gemini-1.5-flash`) が利用可能な場合は、JSON Modeでパースを要求。
  2. APIキー未設定時または通信エラー時は、正規表現・形態素ベースの「フォールバックパーサー」を実行。
     - 「AからBまでC経由」「AからB、Cを通って」「Bに行きたい」などの日本語パターンを高精度に抽出。
  3. 出発地（origin）が省略されている場合は、`userLocationName`（デフォルト「現在地」）を補完。

- **Gemini プロンプト定義**:
  ```text
  システムロール: あなたはカーナビゲーションの意図解析AIです。
  ユーザーの入力テキストから、出発地(origin)、目的地(destination)、経由地(waypoints)を抽出し、以下のJSON形式のみを出力してください。余計な解説は不要です。
  
  JSON Schema:
  {
    "intent": "route_search" | "reroute" | "question" | "unknown",
    "origin": string | null,
    "destination": string,
    "waypoints": string[]
  }
  ```

### 3.2 `geocodingService.ts`（座標解決サービス）[対応要件: REQ-F105]
- **関数シグネチャ**:
  ```typescript
  export async function searchLocation(query: string, currentCoords?: Coordinates): Promise<LocationPoint | null>
  ```
- **内部ロジック**:
  1. **ローカルランドマーク辞書マッチング**:
     - 東京駅 (`35.6812, 139.7671`), 新宿駅 (`35.6896, 139.7006`), 渋谷駅 (`35.6580, 139.7016`), 横浜駅 (`35.4658, 139.6227`), 六本木ヒルズ (`35.6605, 139.7292`), スカイツリー (`35.7100, 139.8107`), お台場 (`35.6298, 139.7745`) などの主要地点は即座に解決（0ms応答）。
  2. **Nominatim API 呼び出し**:
     - エンドポイント: `https://nominatim.openstreetmap.org/search`
     - クエリパラメータ: `format=json&q=${encodeURIComponent(query)}&countrycodes=jp&limit=1`
  3. 「現在地」の場合は、ブラウザのGeolocationまたはデフォルト座標を返却。

### 3.3 `routingService.ts`（ドライブルート探索）[対応要件: REQ-F106]
- **関数シグネチャ**:
  ```typescript
  export async function calculateRoute(points: LocationPoint[]): Promise<RouteData>
  ```
- **内部ロジック**:
  1. 座標列を `lng,lat;lng,lat;...` の形式にシリアライズ。
  2. OSRM API エンドポイント `https://router.project-osrm.org/route/v1/driving/{coords}?overview=full&geometries=geojson&steps=true` にリクエスト。
  3. レスポンスの `routes[0]` をパース:
     - `geometry.coordinates`: GeoJSON座標配列
     - `duration`: 所要時間（秒）を `formatDuration()` で変換（例: 2520秒 → "42分"）
     - `distance`: 総距離（m）を `formatDistance()` で変換（例: 12400m → "12.4 km"）
     - `legs.steps`: 各走行ステップ（交差点名・方向）を抽出。

---

## 4. UIコンポーネント詳細仕様

### 4.1 `MapView.tsx`（ベクター地図）[対応要件: REQ-F102, REQ-F107]
- **Props**:
  ```typescript
  interface MapViewProps {
    routeData: RouteData | null;
    currentPosition: Coordinates | null;
    onMapClick?: (coords: Coordinates) => void;
  }
  ```
- **レイヤー構成**:
  - `route-glow`: `type: 'line'`, `color: '#00F0FF'`, `opacity: 0.4`, `width: 10`, `blur: 3`
  - `route-main`: `type: 'line'`, `color: '#00F0FF'`, `width: 5`, `line-cap: 'round'`, `line-join: 'round'`
- **マーカーDOM**:
  - 出発地: 緑色サークルバッジ「S」
  - 経由地: 橙色サークルバッジ「W1, W2...」
  - 目的地: 赤色サークルバッジ「G」
  - 現在地: パルス波アニメーション付きシアンアイコン

### 4.2 `ChatPanel.tsx`（対話入力UI）[対応要件: REQ-F103]
- **Props**:
  ```typescript
  interface ChatPanelProps {
    messages: ChatMessage[];
    isLoading: boolean;
    onSendMessage: (text: string) => void;
    onSelectSuggestion: (text: string) => void;
  }
  ```
- **クイックサジェスト候補**:
  - 「東京駅から渋谷駅へ」
  - 「新宿駅からお台場海浜公園、六本木経由」
  - 「秋葉原から横浜赤レンガ倉庫、川崎経由」

### 4.3 `RouteInfoCard.tsx`（ルート情報カード）[対応要件: REQ-F108]
- **Props**:
  ```typescript
  interface RouteInfoCardProps {
    routeData: RouteData;
    onClose: () => void;
    onToggleSteps: () => void;
    showSteps: boolean;
  }
  ```
- **表示レイアウト**:
  - 左ブロック: 所要時間（大見出し `42` 分）、到着予定（`18:30` 着）
  - 右ブロック: 距離（`14.2 km`）、経由地チップ
  - 下部: ステップ一覧展開ボタン、案内開始ボタン

---

## 5. スタイル & CSS変数仕様（`src/styles/index.css`）[対応要件: REQ-NF101, REQ-NF102]

```css
:root {
  --bg-app: #0B0F19;
  --bg-panel: rgba(17, 24, 39, 0.85);
  --bg-card: rgba(31, 41, 55, 0.9);
  --bg-input: rgba(15, 23, 42, 0.8);
  
  --border-glow: rgba(0, 240, 255, 0.3);
  --border-subtle: rgba(255, 255, 255, 0.1);
  
  --color-cyan: #00F0FF;
  --color-emerald: #10B981;
  --color-amber: #F59E0B;
  --color-rose: #F43F5E;
  --color-indigo: #6366F1;
  
  --text-primary: #F8FAFC;
  --text-secondary: #94A3B8;
  --text-muted: #64748B;
  
  --glass-backdrop: blur(20px);
  --shadow-hud: 0 10px 30px rgba(0, 0, 0, 0.6), 0 0 1px 1px var(--border-glow);
  --radius-lg: 16px;
  --radius-md: 12px;
  --radius-sm: 8px;
}
```

---

## 6. PWA仕様詳細 [対応要件: REQ-F101, REQ-NF104]

### 6.1 `manifest.webmanifest`
```json
{
  "name": "CoNavi - 対話型スマートカーナビ",
  "short_name": "CoNavi",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#0B0F19",
  "theme_color": "#0B0F19",
  "icons": [
    {
      "src": "/icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

### 6.2 `sw.js`（Service Worker）
- アプリケーションシェル（HTML/CSS/JS/Icons）の静的キャッシュ戦略（Cache-First）。
- 外部地図タイル・APIリクエスト（OSRM/Nominatim）のNetwork-First戦略。

---

## 7. 実装・検証チェックリスト
1. [ ] `npm create vite@latest` による TypeScript + React プロジェクト生成
2. [ ] MapLibre GL JS によるダークベクターマップ描画 (`MapView.tsx`)
3. [ ] 自然言語チャットUIの実装 (`ChatPanel.tsx`)
4. [ ] LLMパーサーモジュールの実装 (`llmService.ts`)
5. [ ] ジオコーディングモジュールの実装 (`geocodingService.ts`)
6. [ ] OSRMルーティングモジュールの実装 (`routingService.ts`)
7. [ ] ルート概要・ステップ表示カードの実装 (`RouteInfoCard.tsx`, `StepList.tsx`)
8. [ ] PWA設定（manifest, Service Worker, アイコン）の構築と動作検証
