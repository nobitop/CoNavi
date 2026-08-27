# 【Phase 4】詳細設計書：走行シミュレーション・音声対話・UIブラッシュアップ

## 1. 概要
本ドキュメントは、基本設計書（`docs/02_基本設計/phase4_basic_design.md`）に基づき、ターンバイターン走行シミュレーションエンジン、Web Speech API による音声合成（TTS）サービス、車載HUDオーバーレイUI、およびカメラ自動追従機能のモジュール詳細仕様、型定義、計算アルゴリズムを定義します。

---

## 2. データ構造・型定義の拡張（`src/types/navigation.ts`）

```typescript
/** 走行シミュレーション状態 [対応要件: REQ-F401, REQ-F402] */
export interface SimulationState {
  isActive: boolean;
  isPaused: boolean;
  speedMultiplier: number; // 1 | 2 | 5
  currentPosition: Coordinates;
  currentHeading: number;  // 進行方位角 (0〜360度)
  currentStepIndex: number;
  currentSpeedKmH: number; // 推定車速 (km/h) (例: 40〜60)
  distanceToNextStepMeters: number;
  totalProgress: number;   // 0.0 〜 1.0 (全体の進行率)
}

/** 音声合成設定 [対応要件: REQ-F403, REQ-F404] */
export interface TtsSettings {
  isMuted: boolean;
  rate: number;   // 読み上げ速度 (デフォルト 1.05)
  pitch: number;  // 音声ピッチ (デフォルト 1.0)
  volume: number; // 音量 (0.0〜1.0)
}
```

---

## 3. サービスモジュール詳細仕様

### 3.1 `driveSimulationService.ts`（走行シミュレーション）[対応要件: REQ-F401, REQ-F402, REQ-NF401]
- **責務**: ルート座標配列（`coordinates: [lng, lat][]`）を基に、時間経過に伴う自車位置・ヘディング角・現在ステップを補間計算してコールバックを発行。
- **補間計算アルゴリズム**:
  1. **総経路長の算出**: 各座標点間の距離（Haversine式）を合算して総距離 $D$ を計算。
  2. **方位角（Bearing）の算出**:
     $$\theta = \text{atan2}(\sin(\Delta \lambda)\cos(\phi_2), \cos(\phi_1)\sin(\phi_2) - \sin(\phi_1)\cos(\phi_2)\cos(\Delta \lambda))$$
  3. **位置更新（60fps requestAnimationFrame / setInterval）**:
     - 基準移動速度: 時速 40km/h（$11.1\text{ m/s}$）$\times$ `speedMultiplier`
     - 各フレームで進んだ距離分、ポリライン上の現在セグメントを線形補間して最新座標を算出。
- **関数シグネチャ**:
  ```typescript
  export class DriveSimulationService {
    start(route: RouteData, speedMultiplier?: number): void
    pause(): void
    resume(): void
    stop(): void
    setSpeedMultiplier(multiplier: number): void
    onUpdate(callback: (state: SimulationState) => void): void
    onStepApproach(callback: (step: RouteStep, distanceMeters: number) => void): void
    onFinish(callback: () => void): void
  }
  ```

### 3.2 `ttsService.ts`（音声合成エンジン）[対応要件: REQ-F403, REQ-F404, REQ-NF402]
- **責務**: ブラウザの `window.speechSynthesis` を利用し、日本語音声（`ja-JP`）によるガイダンス読み上げとミュート制御。
- **関数シグネチャ**:
  ```typescript
  export function speak(text: string, interrupt?: boolean): void
  export function stopSpeaking(): void
  export function toggleTtsMute(): boolean
  export function isTtsMuted(): boolean
  ```
- **ガイダンス発話ルール**:
  - 案内開始時: `「案内を開始します。安全運転を心がけてください。」`
  - 交差点接近時: `「およそ100m先、{instruction}です」`
  - 目的地到着時: `「目的地周辺に到着しました。案内を終了します。」`

---

## 4. UIコンポーネント詳細仕様

### 4.1 `NavigationHudOverlay.tsx`（車載HUDオーバーレイ）[対応要件: REQ-F405, REQ-NF403]
- **配置**: 画面上部（ヘッダー下）にフルブリードでフローティング表示。
- **パーツ仕様**:
  - **特大進行方向アロー**:
    - `left` / `slight left` / `sharp left`: ⬅️ / ↖️ / ↙️
    - `right` / `slight right` / `sharp right`: ➡️ / ↗️ / ↘️
    - `straight`: ⬆️
  - **交差点名・次ステップ指示**: ボールド（20px、白文字）
  - **残距離表示**: 「あと 180m」
  - **速度メーター**: 「52 km/h」
  - **操作ツールバー**: `[ 一時停止 / 再開 ]` `[ 1x / 2x / 5x ]` `[ ✕ 案内終了 ]`

### 4.2 `MapView.tsx`（自車マーカー & カメラ追従拡張）[対応要件: REQ-F401, REQ-F406]
- **自車アイコン（`marker-simulation-car`）**:
  - 先進的なサイバーシアンの車両シンボル。
  - ヘディング角に合わせて `transform: rotate(${heading}deg)` で回転。
- **カメラ追従**:
  - シミュレーション進行中、`map.easeTo({ center: [lng, lat], zoom: 16, pitch: 45, duration: 250 })` で自車を追跡。

### 4.3 `Header.tsx`（音声ミュートボタン拡張）[対応要件: REQ-F404]
- ヘッダー右側にスピーカーアイコンボタン（🔊 音声ON / 🔇 ミュート中）を追加。

---

## 5. Phase 4 実装・検証チェックリスト
1. [ ] `src/types/navigation.ts` に Phase 4 型定義を追加
2. [ ] `src/services/driveSimulationService.ts` の実装（補間・進行・ステップ検知）
3. [ ] `src/services/ttsService.ts` の実装（Web Speech API 音声合成・ミュート管理）
4. [ ] `src/components/NavigationHudOverlay.tsx` の実装（特大アロー・HUDオーバーレイ）
5. [ ] `src/components/MapView.tsx` の自車マーカーヘディング回転 & カメラ追従対応
6. [ ] `src/components/Header.tsx` の音声ミュート切替ボタン追加
7. [ ] `src/App.tsx` へのシミュレーション・TTS統合
8. [ ] 単体・統合テストスクリプト（`scripts/test_phase4.js`）の作成 & 実行
9. [ ] ビルド検証（`npm run build`）
