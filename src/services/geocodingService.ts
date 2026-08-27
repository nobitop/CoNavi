import { Coordinates, LocationPoint } from '../types/navigation';

/**
 * 多段フォールバック型 高精度ジオコーディングサービス (Multi-Tier Geocoder)
 * Tier 1: ローカル拡張辞書 (Major Landmarks & Stations)
 * Tier 2: Nominatim API (OpenStreetMap Japan)
 * Tier 3: Wikipedia Geocoding API (実在するあらゆる建物・施設・ランドマーク)
 * Tier 4: 国土地理院 GSI API (地名・住所検索)
 * Tier 5: クエリ正規化・分割再検索
 * Tier 6: Gemini LLM ジオコーディング推定 (APIキー有効時)
 */

// キャッシュ
const GEO_CACHE = new Map<string, Coordinates>();

// Tier 1: 主要駅・有名ランドマーク・大型商業施設辞書
const EXPANDED_LANDMARKS: Record<string, Coordinates> = {
  // 主要駅（全国主要ターミナル）
  '東京駅': { lat: 35.681236, lng: 139.767125 },
  '新宿駅': { lat: 35.689607, lng: 139.700571 },
  '渋谷駅': { lat: 35.658034, lng: 139.701636 },
  '品川駅': { lat: 35.628471, lng: 139.738760 },
  '池袋駅': { lat: 35.729503, lng: 139.710900 },
  '上野駅': { lat: 35.714167, lng: 139.777409 },
  '秋葉原駅': { lat: 35.698383, lng: 139.773072 },
  '銀座駅': { lat: 35.671989, lng: 139.763965 },
  '六本木駅': { lat: 35.662836, lng: 139.731443 },
  '新橋駅': { lat: 35.666379, lng: 139.758340 },
  '横浜駅': { lat: 35.465786, lng: 139.622715 },
  '川崎駅': { lat: 35.531326, lng: 139.696898 },
  '大宮駅': { lat: 35.906295, lng: 139.623999 },
  '千葉駅': { lat: 35.613309, lng: 140.113063 },
  '名古屋駅': { lat: 35.170915, lng: 136.881537 },
  '京都駅': { lat: 34.985849, lng: 135.758767 },
  '新大阪駅': { lat: 34.733480, lng: 135.500109 },
  '大阪駅': { lat: 34.702485, lng: 135.495951 },
  '博多駅': { lat: 33.590355, lng: 130.420682 },
  '札幌駅': { lat: 43.068661, lng: 141.350755 },
  '仙台駅': { lat: 38.260132, lng: 140.882438 },

  // 有名ビル・複合施設・タワー
  '東京タワー': { lat: 35.658581, lng: 139.745433 },
  '東京スカイツリー': { lat: 35.710063, lng: 139.810700 },
  'スカイツリー': { lat: 35.710063, lng: 139.810700 },
  '六本木ヒルズ': { lat: 35.660464, lng: 139.729249 },
  '虎ノ門ヒルズ': { lat: 35.667466, lng: 139.747855 },
  '麻布台ヒルズ': { lat: 35.659610, lng: 139.743410 },
  '渋谷スクランブルスクエア': { lat: 35.658420, lng: 139.702150 },
  '渋谷ヒカリエ': { lat: 35.659180, lng: 139.703685 },
  'ヒカリエ': { lat: 35.659180, lng: 139.703685 },
  'ミッドタウン': { lat: 35.665720, lng: 139.730890 },
  '東京ミッドタウン': { lat: 35.665720, lng: 139.730890 },
  'ミッドタウン日比谷': { lat: 35.673800, lng: 139.759200 },
  'サンシャイン60': { lat: 35.729167, lng: 139.718056 },
  'サンシャインシティ': { lat: 35.729167, lng: 139.718056 },
  '丸ビル': { lat: 35.681120, lng: 139.763890 },
  '新丸ビル': { lat: 35.682500, lng: 139.764720 },
  '丸の内ビルディング': { lat: 35.681120, lng: 139.763890 },
  '恵比寿ガーデンプレイス': { lat: 35.642500, lng: 139.713890 },
  'あべのハルカス': { lat: 34.645768, lng: 135.514007 },
  '横浜ランドマークタワー': { lat: 35.454722, lng: 139.631389 },
  'ランドマークタワー': { lat: 35.454722, lng: 139.631389 },

  // イベント施設・スタジアム・展示場
  '東京ビッグサイト': { lat: 35.632053, lng: 139.797805 },
  'ビッグサイト': { lat: 35.632053, lng: 139.797805 },
  '幕張メッセ': { lat: 35.647302, lng: 140.034652 },
  'パシフィコ横浜': { lat: 35.459720, lng: 139.636390 },
  '東京ドーム': { lat: 35.705640, lng: 139.751891 },
  '東京ドームシティ': { lat: 35.704961, lng: 139.752559 },
  '明治神宮野球場': { lat: 35.674444, lng: 139.717222 },
  '神宮球場': { lat: 35.674444, lng: 139.717222 },
  '国立競技場': { lat: 35.677778, lng: 139.714444 },
  '横浜スタジアム': { lat: 35.443310, lng: 139.640057 },
  '日産スタジアム': { lat: 35.510044, lng: 139.606247 },
  '味の素スタジアム': { lat: 35.664170, lng: 139.527220 },
  'さいたまスーパーアリーナ': { lat: 35.894722, lng: 139.630833 },

  // テーマパーク・観光地
  '東京ディズニーランド': { lat: 35.632659, lng: 139.881417 },
  'ディズニーランド': { lat: 35.632659, lng: 139.881417 },
  '東京ディズニーシー': { lat: 35.627222, lng: 139.885000 },
  'ディズニーシー': { lat: 35.627222, lng: 139.885000 },
  'ユニバーサルスタジオジャパン': { lat: 34.665556, lng: 135.432222 },
  'USJ': { lat: 34.665556, lng: 135.432222 },
  'お台場海浜公園': { lat: 35.629815, lng: 139.774567 },
  'お台場': { lat: 35.629815, lng: 139.774567 },
  'ダイバーシティ東京': { lat: 35.625280, lng: 139.775560 },
  'レインボーブリッジ': { lat: 35.636564, lng: 139.763144 },
  '横浜赤レンガ倉庫': { lat: 35.452671, lng: 139.642847 },
  '赤レンガ倉庫': { lat: 35.452671, lng: 139.642847 },
  '横浜中華街': { lat: 35.443125, lng: 139.645714 },
  '中華街': { lat: 35.443125, lng: 139.645714 },
  'みなとみらい': { lat: 35.458021, lng: 139.632297 },
  '浅草寺': { lat: 35.714765, lng: 139.796655 },
  '浅草': { lat: 35.714765, lng: 139.796655 },
  '羽田空港': { lat: 35.549393, lng: 139.779839 },
  '成田空港': { lat: 35.771987, lng: 140.392850 },
  '皇居': { lat: 35.685175, lng: 139.752799 },
  '明治神宮': { lat: 35.676398, lng: 139.699326 }
};

// 1. Nominatim 検索
async function searchNominatim(query: string): Promise<Coordinates | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=jp&limit=1`;
    const response = await fetch(url, {
      headers: {
        'Accept-Language': 'ja,en',
        'User-Agent': 'CoNavi-App/1.0'
      }
    });

    if (response.ok) {
      const data = await response.json();
      if (data && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon)
        };
      }
    }
  } catch (error) {
    // ignore
  }
  return null;
}

// 2. Wikipedia ジオコーディング（実在する建造物・企業・施設に極めて強力）
async function searchWikipedia(query: string): Promise<Coordinates | null> {
  try {
    const wikiUrl = `https://ja.wikipedia.org/w/api.php?action=query&prop=coordinates&titles=${encodeURIComponent(query)}&format=json&origin=*`;
    const response = await fetch(wikiUrl);
    if (response.ok) {
      const data = await response.json();
      const pages = data.query?.pages;
      if (pages) {
        const pageId = Object.keys(pages)[0];
        if (pageId !== '-1' && pages[pageId].coordinates && pages[pageId].coordinates.length > 0) {
          const c = pages[pageId].coordinates[0];
          return { lat: c.lat, lng: c.lon };
        }
      }
    }
  } catch (error) {
    // ignore
  }
  return null;
}

// 3. 国土地理院 GSI API
async function searchGSI(query: string): Promise<Coordinates | null> {
  try {
    const gsiUrl = `https://msearch.gsi.go.jp/msearch/msearch.php?q=${encodeURIComponent(query)}`;
    const response = await fetch(gsiUrl);
    if (response.ok) {
      const data = await response.json();
      if (data && data.length > 0 && data[0].geometry?.coordinates) {
        const coords = data[0].geometry.coordinates; // [lng, lat]
        return { lat: coords[1], lng: coords[0] };
      }
    }
  } catch (error) {
    // ignore
  }
  return null;
}

// 4. Gemini API によるスマートジオコーディング（実在する建物・店舗の緯度経度推定）
async function searchByGemini(query: string): Promise<Coordinates | null> {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const prompt = `
あなたは日本の高精度ジオコーディングAIです。
日本の建物・施設・地点名「${query}」の代表的な緯度(lat)と経度(lng)をJSON形式で返してください。
日本国内の正確な座標を出力してください。

JSON形式（JSONのみ出力）:
{
  "lat": 35.xxxxxx,
  "lng": 139.xxxxxx
}
`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });

    if (response.ok) {
      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        const parsed = JSON.parse(text);
        if (parsed.lat && parsed.lng && parsed.lat > 20 && parsed.lat < 46 && parsed.lng > 120 && parsed.lng < 155) {
          return { lat: Number(parsed.lat), lng: Number(parsed.lng) };
        }
      }
    }
  } catch (error) {
    // ignore
  }
  return null;
}

export async function searchLocation(query: string, currentCoords?: Coordinates): Promise<LocationPoint | null> {
  const cleanName = query.trim();
  if (!cleanName) return null;

  // 「現在地」「ここ」の場合
  if (cleanName === '現在地' || cleanName === 'ここ' || cleanName === '今いる場所') {
    const coords = currentCoords || { lat: 35.681236, lng: 139.767125 };
    return {
      name: '現在地',
      lat: coords.lat,
      lng: coords.lng,
      address: '現在地周辺'
    };
  }

  // キャッシュチェック
  if (GEO_CACHE.has(cleanName)) {
    const c = GEO_CACHE.get(cleanName)!;
    return { name: cleanName, lat: c.lat, lng: c.lng, address: cleanName };
  }

  // Tier 1: ローカル辞書（完全一致 & 「駅」正規化）
  if (EXPANDED_LANDMARKS[cleanName]) {
    const c = EXPANDED_LANDMARKS[cleanName];
    GEO_CACHE.set(cleanName, c);
    return { name: cleanName, lat: c.lat, lng: c.lng, address: cleanName };
  }

  const withStation = cleanName.endsWith('駅') ? cleanName : `${cleanName}駅`;
  if (EXPANDED_LANDMARKS[withStation]) {
    const c = EXPANDED_LANDMARKS[withStation];
    GEO_CACHE.set(cleanName, c);
    return { name: cleanName, lat: c.lat, lng: c.lng, address: withStation };
  }

  const withoutStation = cleanName.replace(/駅$/, '');
  if (EXPANDED_LANDMARKS[withoutStation]) {
    const c = EXPANDED_LANDMARKS[withoutStation];
    GEO_CACHE.set(cleanName, c);
    return { name: cleanName, lat: c.lat, lng: c.lng, address: withoutStation };
  }

  // Tier 2: Nominatim (OpenStreetMap)
  let coords = await searchNominatim(cleanName);
  if (coords) {
    GEO_CACHE.set(cleanName, coords);
    return { name: cleanName, lat: coords.lat, lng: coords.lng, address: cleanName };
  }

  // Tier 3: Wikipedia ジオコーディング
  coords = await searchWikipedia(cleanName);
  if (coords) {
    GEO_CACHE.set(cleanName, coords);
    return { name: cleanName, lat: coords.lat, lng: coords.lng, address: `${cleanName}（Wikipedia登録位置）` };
  }

  // Tier 4: 国土地理院 (GSI)
  coords = await searchGSI(cleanName);
  if (coords) {
    GEO_CACHE.set(cleanName, coords);
    return { name: cleanName, lat: coords.lat, lng: coords.lng, address: `${cleanName}（国土地理院）` };
  }

  // Tier 5: サブワード・プレフィックス分割再試行（例: 「渋谷のヒカリエ」→「渋谷 ヒカリエ」、「サンシャイン60ビル」→「サンシャイン60」）
  const simplified = cleanName
    .replace(/(ビルディング|ビル|タワー|センター|モール)$/, '')
    .replace(/^(東京都|大阪府|京都府|神奈川県|愛知県|埼玉県|千葉県|福岡県|北海道)/, '')
    .trim();

  if (simplified && simplified !== cleanName) {
    // 辞書・Nominatim・Wikipediaを再チェック
    if (EXPANDED_LANDMARKS[simplified]) {
      const c = EXPANDED_LANDMARKS[simplified];
      GEO_CACHE.set(cleanName, c);
      return { name: cleanName, lat: c.lat, lng: c.lng, address: simplified };
    }
    coords = await searchNominatim(simplified) || await searchWikipedia(simplified) || await searchGSI(simplified);
    if (coords) {
      GEO_CACHE.set(cleanName, coords);
      return { name: cleanName, lat: coords.lat, lng: coords.lng, address: simplified };
    }
  }

  // Tier 6: Gemini LLM ジオコーディング推定
  coords = await searchByGemini(cleanName);
  if (coords) {
    GEO_CACHE.set(cleanName, coords);
    return { name: cleanName, lat: coords.lat, lng: coords.lng, address: `${cleanName}（AI推定座標）` };
  }

  // すべて失敗した場合
  console.warn(`[CoNavi] Location "${cleanName}" could not be resolved by any geocoding tier.`);
  return null;
}
