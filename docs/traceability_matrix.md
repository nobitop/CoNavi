# 【CoNavi】全フェーズ要件トレーサビリティマトリクス (Traceability Matrix)

## 1. Phase 1 機能要件 トレーサビリティマトリクス

| 要件ID | 要件定義 (概要) | 基本設計 (モジュール・配置) | 詳細設計 (実装仕様・関数・型) | 網羅状況 |
|---|---|---|---|:---:|
| **REQ-F101** | **現在地取得 & 初期表示**<br>GPS座標取得・東京中心フォールバック | `components/Header.tsx`<br>`components/MapView.tsx` | 詳細設計 2 `Coordinates`<br>詳細設計 4.1 `MapViewProps`<br>- `currentPosition` | 済 |
| **REQ-F102** | **自然言語入力インターフェース**<br>テキスト入力、音声入力ボタン、チップ | `components/ChatPanel.tsx`<br>レイアウト 2.1 | 詳細設計 4.2 `ChatPanelProps`<br>詳細設計 5.2 CSS `.chat-panel` | 済 |
| **REQ-F103** | **自然言語ルート意図・地点抽出**<br>出発地・目的地・経由地パース | `services/llmService.ts`<br>アーキテクチャ 1.1 | 詳細設計 2 `ParsedRouteIntent`<br>詳細設計 3.1 `parseRouteIntent()` | 済 |
| **REQ-F104** | **ジオコーディング**<br>地名から緯度経度への変換 | `services/geocodingService.ts`<br>アーキテクチャ 1.1 | 詳細設計 3.2 `searchLocation()`<br>多段フォールバック仕様 | 済 |
| **REQ-F105** | **ルート探索 & 所要時間計算**<br>OSRM API連携、距離・所要時間算出 | `services/routingService.ts`<br>アーキテクチャ 1.1 | 詳細設計 2 `RouteData`<br>詳細設計 3.3 `calculateRoute()` | 済 |
| **REQ-F106** | **地図上へのルート・ピン描画**<br>発光ポリライン、カスタムマーカー | `components/MapView.tsx`<br>レイアウト 2.1 | 詳細設計 4.1 `MapView.tsx`<br>詳細設計 5.1 ネオングローレイヤー | 済 |
| **REQ-F107** | **ルート概要・所要時間表示**<br>所要時間特大表示、到着時刻、距離 | `components/RouteInfoCard.tsx`<br>レイアウト 2.1 | 詳細設計 4.3 `RouteInfoCard.tsx`<br>詳細設計 5.2 CSS `.route-info-card` | 済 |
| **REQ-F108** | **ターンバイターン交差点案内**<br>ステップ一覧、展開/折りたたみ | `components/StepList.tsx`<br>`components/RouteInfoCard.tsx` | 詳細設計 2 `RouteStep`<br>詳細設計 4.4 `StepList.tsx` | 済 |

---

## 2. Phase 2 機能要件 トレーサビリティマトリクス

| 要件ID | 要件定義 (概要) | 基本設計 (モジュール・配置) | 詳細設計 (実装仕様・関数・型) | 網羅状況 |
|---|---|---|---|:---:|
| **REQ-F201** | **「いつものルート」登録・管理**<br>常用ルートの保存・取得・プロファイル化 | `services/customRouteService.ts`<br>`components/UsualRoutesModal.tsx` | 詳細設計 2 `UsualRouteProfile`<br>詳細設計 3.1 `customRouteService`<br>- `getUsualRoutes()`, `saveUsualRoute()` | 済 |
| **REQ-F202** | **交通事象・遅延シミュレータ**<br>事故渋滞・工事規制の発生と遅延時間設定 | `services/trafficService.ts`<br>`components/TrafficSimulatorModal.tsx` | 詳細設計 2 `TrafficIncident`<br>詳細設計 3.2 `trafficService`<br>- `getTrafficIncidents()`, `toggleIncident()` | 済 |
| **REQ-F203** | **ルート差分・比較アナライザー**<br>いつもの道と迂回道の時間・距離・遅延差分解析 | `services/routeComparisonService.ts`<br>アーキテクチャ 1.1 | 詳細設計 2 `RouteComparisonResult`<br>詳細設計 3.3 `compareRoutes()`<br>- 短縮時間・距離差計算アルゴリズム | 済 |
| **REQ-F204** | **変更理由の自然言語解説生成 (LLM)**<br>道路名・原因・短縮時間の自然言語説明文生成 | `services/llmExplanationService.ts`<br>シーケンス 4 | 詳細設計 3.4 `generateExplanation()`<br>- Gemini プロンプト定義<br>- スマートフォールバックテンプレート | 済 |
| **REQ-F205** | **デュアルルート比較マップ描画**<br>迂回シアン実線といつもの道赤破線の同時重畳表示 | `components/MapView.tsx` 拡張<br>レイアウト 2.1 | 詳細設計 4.1 `MapView.tsx`<br>- `alt-glow`, `alt-main`, `usual-main`<br>- 事故・工事マーカーピン仕様 | 済 |
| **REQ-F206** | **ルート比較・理由説明パネル UI**<br>理由解説バナー、対比グリッド、ルート選択 | `components/RouteComparisonCard.tsx`<br>レイアウト 2.2 | 詳細設計 4.2 `RouteComparisonCard.tsx`<br>- 理由バナー、対比メトリクス表示<br>- 迂回/いつもの道 選択トグル | 済 |
| **REQ-F207** | **対話での理由質問対応**<br>「なんでこっちを通るの？」へのチャット回答 | `components/ChatPanel.tsx`<br>`App.tsx` | 詳細設計 3.4 & 4.2<br>- 質問意図検出・理由即答ハンドラ | 済 |

---

## 3. Phase 3 機能要件 トレーサビリティマトリクス

| 要件ID | 要件定義 (概要) | 基本設計 (モジュール・配置) | 詳細設計 (実装仕様・関数・型) | 網羅状況 |
|---|---|---|---|:---:|
| **REQ-F301** | **特定道路の指定・経由検索**<br>山手通り、青山通り等の道路指定ルート探索 | `services/roadNetworkService.ts`<br>`services/constrainedRoutingService.ts` | 詳細設計 3.1 `roadNetworkService`<br>詳細設計 3.3 `getRoadWaypoints()` | 済 |
| **REQ-F302** | **特定道路の回避・除外検索**<br>明治通り、高速道路等を避けた迂回ルート探索 | `services/roadNetworkService.ts`<br>`services/constrainedRoutingService.ts` | 詳細設計 3.1 `getBypassWaypoints()`<br>詳細設計 3.3 回避アンカー補間 | 済 |
| **REQ-F303** | **「右折回避（左折優先）」ルート生成**<br>交差点の右折回数を最小化した安全ルート生成 | `services/constrainedRoutingService.ts`<br>`components/RouteInfoCard.tsx` | 詳細設計 2 `ConstraintMetrics`<br>詳細設計 3.3 右折回数計数 & ペナルティ解法<br>詳細設計 4.1 右折削減数バッジ | 済 |
| **REQ-F304** | **施設寄り道（POI立ち寄り）検索**<br>ルート沿道のコンビニ・GS・カフェ立ち寄り | `services/poiService.ts`<br>`components/MapView.tsx` | 詳細設計 2 `PoiLocationPoint`<br>詳細設計 3.2 `findAlongRoutePoi()`<br>詳細設計 4.2 POIアイコンピン仕様 | 済 |
| **REQ-F305** | **複合条件パーサー (LLM / ルール)**<br>道路指定・回避・右折・POIの複合抽出 | `services/llmService.ts`<br>`components/ChatPanel.tsx` | 詳細設計 2 `RouteConstraints`<br>詳細設計 3.4 複合制約正規表現/LLM<br>詳細設計 4.3 クイック制約チップ | 済 |
| **REQ-F306** | **制約適用ルート解説 & バッジ表示**<br>適用された条件バッジと自然言語解説 | `components/RouteInfoCard.tsx`<br>レイアウト 2.1 | 詳細設計 2 `ConstrainedRouteData`<br>詳細設計 4.1 制約バッジ領域仕様 | 済 |

---

## 4. Phase 4 機能要件 トレーサビリティマトリクス

| 要件ID | 要件定義 (概要) | 基本設計 (モジュール・配置) | 詳細設計 (実装仕様・関数・型) | 網羅状況 |
|---|---|---|---|:---:|
| **REQ-F401** | **ターンバイターン走行シミュレータ**<br>ルート上の滑らかな自車移動とステップ進行 | `services/driveSimulationService.ts`<br>`components/MapView.tsx` | 詳細設計 2 `SimulationState`<br>詳細設計 3.1 `DriveSimulationService`<br>- 60fps 線形補間 | 済 |
| **REQ-F402** | **シミュレーション再生コントロール**<br>再生/一時停止、倍速（1x/2x/5x）切り替え | `services/driveSimulationService.ts`<br>`components/NavigationHudOverlay.tsx` | 詳細設計 3.1 `setSpeedMultiplier()`<br>詳細設計 4.1 操作ツールバー仕様 | 済 |
| **REQ-F403** | **音声合成案内 (Text-to-Speech)**<br>案内開始・交差点手前100mの音声自動読み上げ | `services/ttsService.ts`<br>アーキテクチャ 1.1 | 詳細設計 3.2 `speak()`<br>- Web Speech API 日本語音声 | 済 |
| **REQ-F404** | **音声読み上げミュート制御**<br>音声案内ON/OFF切り替え | `services/ttsService.ts`<br>`components/Header.tsx` | 詳細設計 2 `TtsSettings`<br>詳細設計 3.2 `toggleTtsMute()`<br>詳細設計 4.3 スピーカーボタン | 済 |
| **REQ-F405** | **車載HUDターンバイターン・オーバーレイ**<br>特大アロー・交差点名・残距離・車速HUD | `components/NavigationHudOverlay.tsx`<br>レイアウト 2.1 | 詳細設計 4.1 `NavigationHudOverlay`<br>- 特大アロー方向判定マッピング | 済 |
| **REQ-F406** | **カメラ追従 & 車両ヘッドアップ表示**<br>車両アイコン回転と地図自動パン | `components/MapView.tsx`<br>レイアウト 2.2 | 詳細設計 4.2 `MapView.tsx`<br>- `map.easeTo()` 自車追従<br>- `marker-simulation-car` ヘディング角 | 済 |

---

## 5. 全フェーズ 非機能要件 トレーサビリティマトリクス

| 要件ID | 非機能要件 (概要) | 基本設計 (方針) | 詳細設計 (具体化) | 網羅状況 |
|---|---|---|---|:---:|
| **REQ-NF101** | **車載ダークUI / デザイン** | Phase 1 基本設計 2.2 | Phase 1 詳細設計 5.1 CSS変数仕様 | 済 |
| **REQ-NF102** | **レスポンシブ** | Phase 1 基本設計 2.1 | Phase 1 詳細設計 4.1〜4.3 UI配置仕様 | 済 |
| **REQ-NF103** | **パフォーマンス** | Phase 1 基本設計 1.1 | Phase 1 詳細設計 3.2 ランドマークキャッシュ | 済 |
| **REQ-NF104** | **PWA・稼働環境** | Phase 1 基本設計 1.1 | Phase 1 詳細設計 6.1, 6.2 PWA仕様 | 済 |
| **REQ-NF201** | **デュアルルート視認性** | Phase 2 基本設計 2.1 | Phase 2 詳細設計 4.1 ネオンシアン vs 赤破線カラー | 済 |
| **REQ-NF202** | **自然言語の明瞭性** | Phase 2 基本設計 2.2 | Phase 2 詳細設計 3.4 2〜3文要約プロンプト | 済 |
| **REQ-NF203** | **比較レスポンス性能** | Phase 2 基本設計 1.1 | Phase 2 詳細設計 3.3 非同期並列探索 | 済 |
| **REQ-NF204** | **常用ルート永続化** | Phase 2 基本設計 3 | Phase 2 詳細設計 3.1 LocalStorage/IndexedDB | 済 |
| **REQ-NF301** | **自然言語解析の柔軟性** | Phase 3 基本設計 1.1 | Phase 3 詳細設計 3.4 表現揺れ吸収正規表現 | 済 |
| **REQ-NF302** | **探索レスポンス速度** | Phase 3 基本設計 1.1 | Phase 3 詳細設計 3.3 沿道事前インデックス探索 | 済 |
| **REQ-NF303** | **視覚的フィードバック** | Phase 3 基本設計 2.1 | Phase 3 詳細設計 4.2 POIアイコンピン・バッジ | 済 |
| **REQ-NF401** | **アニメーション滑らかさ** | Phase 4 基本設計 1.1 | Phase 4 詳細設計 3.1 60fps 線形補間 | 済 |
| **REQ-NF402** | **音声再生の即時性** | Phase 4 基本設計 1.1 | Phase 4 詳細設計 3.2 事前インスタンス化 | 済 |
| **REQ-NF403** | **車載視認性・HUD** | Phase 4 基本設計 2.1 | Phase 4 詳細設計 4.1 特大アロー & 高コントラスト | 済 |

---

## 6. 確認結果
Phase 1 から Phase 4 までの全機能要件（REQ-F101〜F406）および全非機能要件（REQ-NF101〜NF403）が、アーキテクチャ・モジュールへ割り当てられ、詳細設計にて具体的な型・関数・CSS・アルゴリズムへと漏れなくブレークダウンされていることを確認いたしました。
