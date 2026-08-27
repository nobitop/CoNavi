# 【Phase 4】基本設計書：走行シミュレーション・音声対話・UIブラッシュアップ

## 1. システム構成 & アーキテクチャ拡張

### 1.1 全体アーキテクチャ図（Phase 4 拡張）
```mermaid
graph TD
    subgraph Client ["フロントエンド (CoNavi PWA App)"]
        UI["UIレイヤー (App / Layout)"]
        NavHud["NavigationHudOverlay (特大アロー・交差点名・残距離・車速)\n[REQ-F405]"]
        SimControls["SimulationControls (再生/一時停止/倍速切替)\n[REQ-F402]"]
        MapComp["MapView (車両ヘディング回転・カメラ自動追従)\n[REQ-F401, REQ-F406]"]
        HeaderComp["Header (音声ミュート切替 🔊/🔇)\n[REQ-F404]"]
    end

    subgraph ServiceLayer ["Phase 4 サービスレイヤー"]
        SimSvc["driveSimulationService (線形補間・進行管理)\n[REQ-F401, REQ-NF401]"]
        TtsSvc["ttsService (Web Speech API 音声合成)\n[REQ-F403, REQ-F404, REQ-NF402]"]
    end

    UI --> NavHud
    UI --> SimControls
    UI --> MapComp
    UI --> HeaderComp

    SimControls <--> SimSvc
    SimSvc --> MapComp
    SimSvc --> NavHud
    SimSvc -- "交差点接近イベント (100m手前)" --> TtsSvc
```

---

## 2. 画面設計 & UIレイアウト拡張

### 2.1 車載HUDターンバイターン・オーバーレイ [対応要件: REQ-F405, REQ-NF403]
- **配置**: 画面上部（ヘッダー下）に大きく浮遊配置。
- **表示パーツ**:
  - **進行方向特大アロー**: ⬅️ 左折 / ➡️ 右折 / ↖️ 斜め左 / ↗️ 斜め右 / ⬆️ 直進（鮮やかなネオンシアン / エメラルド発光）
  - **交差点・道路名**: 「原宿交差点」「山手通り」等を視認性の高いボールドフォントで表示
  - **残距離 & 車速メーター**: 「あと 250m」「45 km/h」
  - **シミュレーション操作バー**: 再生/一時停止、速度（`1x` / `2x` / `5x`）、案内終了ボタン

### 2.2 車両アイコン & カメラ追従（`MapView.tsx`） [対応要件: REQ-F401, REQ-F406]
- ルート上を移動する自車アイコン（車載風の矢印・パルス発光付きシアンカー）。
- 進行方向の角度（ヘディング/方位角）を算出してアイコンを滑らかに回転。
- 車両の移動に合わせて地図が滑らかに追従（`map.easeTo`）。

### 2.3 音声合成案内（TTS） & ミュート制御 [対応要件: REQ-F403, REQ-F404]
- ヘッダーバーに「🔊 音声案内 ON/OFF」ボタンを追加。
- アシスタントからの案内メッセージ、および交差点接近時（手前100m相当）に自動で「およそ300m先、左方向です」等を日本語音声で読み上げ。

---

## 3. コンポーネント構成 & 責務マッピング

| コンポーネント / モジュール | 責務概要 | 対応要件ID |
|---|---|---|
| `src/services/driveSimulationService.ts` | ルート線形補間計算、60fpsタイマーによる車両位置更新、速度（1x/2x/5x）制御、ステップ接近検知 | REQ-F401, REQ-F402, REQ-NF401 |
| `src/services/ttsService.ts` | Web Speech API（`speechSynthesis`）を用いた音声合成、日本語ボイス選択、ミュート状態管理 | REQ-F403, REQ-F404, REQ-NF402 |
| `src/components/NavigationHudOverlay.tsx` | 走行中の特大アロー、交差点名、残距離、現在速度、再生速度ボタンのHUDオーバーレイ表示 | REQ-F405, REQ-F402 |
| `src/components/MapView.tsx` (拡張) | 自車マーカーのヘディング回転描画、カメラ追従アニメーション | REQ-F401, REQ-F406 |
| `src/components/Header.tsx` (拡張) | 音声ミュートトグル（🔊/🔇）ボタンの追加 | REQ-F404 |

---

## 4. データフロー & 処理シーケンス

```mermaid
sequenceDiagram
    autonumber
    actor Driver as ドライバー
    participant UI as NavigationHudOverlay
    participant Sim as driveSimulationService [REQ-F401]
    participant TTS as ttsService [REQ-F403]
    participant Map as MapView [REQ-F406]

    Driver->>UI: 「案内スタート」押下
    UI->>TTS: speak("案内を開始します。安全運転を心がけてください。")
    UI->>Sim: startSimulation(routeData, speedFactor=1.0)
    
    loop 60fps Animation Frame
        Sim->>Sim: 現在位置座標・ヘディング角・残距離を補間算出
        Sim->>Map: updateVehiclePosition(lat, lng, heading)
        Sim->>UI: updateHudState(currentStep, distanceToNext, speed)
        
        opt 交差点接近時（手前100mに到達 & 未発話）
            Sim->>TTS: speak("およそ100m先、{step.instruction}です")
        end
    end

    Driver->>UI: 「2x」速へ変更
    UI->>Sim: setSpeedFactor(2.0)
    
    Driver->>UI: 「案内終了」押下
    UI->>Sim: stopSimulation()
    UI->>TTS: speak("目的地周辺です。案内を終了します。")
```

---

## 5. データモデル定義（型定義）

```typescript
/** 走行シミュレーション状態 [対応要件: REQ-F401, REQ-F402] */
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

/** 音声設定 [対応要件: REQ-F404] */
export interface TtsSettings {
  isMuted: boolean;
  rate: number;   // 読み上げ速度 (デフォルト 1.0)
  pitch: number;  // 音声ピッチ (デフォルト 1.0)
  volume: number; // 音量 (0.0〜1.0)
}
```

---

## 6. 次のステップ
本基本設計書がユーザーによって承認された後、**Phase 4 詳細設計書（補間アルゴリズム・TTSキュー・型定義・トレーサビリティ）** の作成へ進みます。
