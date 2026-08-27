# CoNavi (コーナビ) - 自然言語対話型スマートカーナビ PWA

<p align="center">
  <img src="public/icon-192.svg" width="96" height="96" alt="CoNavi Logo" />
</p>

<p align="center">
  <b>自然言語で直感的に操作・対話できる車載向け次世代スマートカーナビゲーション PWA</b>
</p>

---

## 🌟 2大独自コア機能

### 1. 「いつものルート」比較 & 理由説明 AI
普段通る定番ルート（通勤・ドライブ）上の事故渋滞や工事規制をリアルタイム検知。
地図上にデュアルルート（推奨迂回シアン実線 ⇄ いつもの道赤破線）を重ねて可視化し、**「なぜいつもの道と違うのか（原因・場所・短縮時間）」を自然言語と音声で明快に解説**します。

### 2. 細かな自然言語制約ルート検索
- **「右折を避けて」**: 交差点での右折回数を最小化する左折優先ルートの生成。
- **「山手通り経由」「明治通りを避けて」**: 特定道路の指定および回避迂回ルーティング。
- **「途中でコンビニ / ガソリンスタンド / カフェに寄って」**: ルート進行方向沿いの施設を自動検索して経由地へ追加。

---

## 🚗 主な機能と特徴

- **車載ライクなプレミアムUI**: 夜間・日中問わず眩惑しないサイバーシアンネオングロー＆グラスモフィズム設計。
- **PWA（Progressive Web App）**: 常時オンライン前提、スタンドアロン全画面表示・Service Worker対応。
- **多段ジオコーディング**: Wikipedia API / 国土地理院 GSI / Nominatim / ローカル辞書 / Gemini AI を組み合わせ、日本の建物名・商業施設を確実に特定。
- **ターンバイターン走行シミュレーション**: 60fps 線形補間アニメーション、1x/2x/5x倍速再生、一時停止・停止。
- **Web Speech API 音声対話 & TTS**: 音声入力によるハンズフリー操作、交差点手前100mでの自動音声ガイダンス、ミュート切替。
- **特大アロー車載HUDオーバーレイ**: 次の進行方向アロー、交差点名、残距離、車速メーター、自車方位角回転・カメラ自動追従。

---

## 🛠 技術スタック

- **フロントエンド**: React 18 / TypeScript / Vite
- **地図描画**: MapLibre GL JS / Carto Dark Matter / OpenStreetMap
- **ルーティング**: OSRM (Open Source Routing Machine) API
- **ジオコーディング**: Nominatim API / Wikipedia Geocoding API / 国土地理院 API
- **自然言語・AI**: Google Gemini API (gemini-1.5-flash) / 高精度日本語パーサー
- **音声認識 & 合成**: Web Speech API (`SpeechRecognition` & `SpeechSynthesis`)
- **アイコン & デザイン**: Lucide React / Vanilla CSS

---

## 📂 プロジェクト構成

```text
CoNavi/
├── docs/                      # 開発ドキュメント体系
│   ├── 01_要件定義/           # Phase 1〜4 要件定義書
│   ├── 02_基本設計/           # Phase 1〜4 基本設計書
│   ├── 03_詳細設計/           # Phase 1〜4 詳細設計書
│   └── traceability_matrix.md # 要件〜詳細設計トレーサビリティマトリクス
├── src/
│   ├── components/            # UIコンポーネント (HUD, MapView, ChatPanel, etc.)
│   ├── services/              # サービス層 (制約ルーティング, ジオコーダ, TTS, 走行シミュレータ)
│   ├── styles/                # CSSデザインシステム (車載ダークUI, ネオングロー)
│   ├── types/                 # TypeScript型定義
│   └── App.tsx                # メインアプリケーション
├── public/                    # PWAマニフェスト, アイコン, Service Worker
└── package.json
```

---

## 🚀 クイックスタート

### 1. 依存関係のインストール
```bash
npm install
```

### 2. 環境変数の設定 (オプション)
Gemini API を使用する場合、プロジェクトルートに `.env` を作成してください（未設定でも高精度なローカルパーサー & スマートテンプレートで全機能が動作します）。
```env
VITE_GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. 開発サーバーの起動
```bash
npm run dev
```
ブラウザで `http://localhost:5173/` を開いてご利用ください。

### 4. 本番ビルド
```bash
npm run build
```

---

## 📜 ライセンス
MIT License
