import { ParsedRouteIntent, IntentType, RouteConstraints, PoiCategory } from '../types/navigation';
import { getUsualRoutes } from './customRouteService';

/**
 * 自然言語入力から意図、出発地、目的地、経由地、および細かな制約条件を抽出するサービス (Phase 1, 2, 3)
 */

export function extractConstraints(query: string): RouteConstraints {
  const constraints: RouteConstraints = {};

  // 1. 右折回避（左折優先）
  if (/(右折.*(?:避|へら|なし|しない|きらい|少なく)|左折.*(?:優先|メイン|だけ))/i.test(query)) {
    constraints.avoidRightTurns = true;
  }

  // 2. 有料道路回避
  if (/(高速.*(?:使わない|避け|なし|使わず)|一般道.*(?:優先|だけ))/i.test(query)) {
    constraints.avoidTolls = true;
  }

  // 3. 特定道路の指定（Prefer Roads）
  const preferMatches: string[] = [];
  const preferPattern = /(山手通り|明治通り|青山通り|甲州街道|外苑東通り|環七|環八).*(?:経由|通って|使って|優先|通る)/;
  const pm = query.match(preferPattern);
  if (pm) {
    preferMatches.push(pm[1]);
  }
  if (preferMatches.length > 0) {
    constraints.preferRoads = preferMatches;
  }

  // 4. 特定道路の回避（Avoid Roads）
  const avoidMatches: string[] = [];
  const avoidPattern = /(明治通り|山手通り|青山通り|甲州街道|外苑東通り).*(?:避けて|使わないで|通らないで|回避|使わず)/;
  const am = query.match(avoidPattern);
  if (am) {
    avoidMatches.push(am[1]);
  }
  if (avoidMatches.length > 0) {
    constraints.avoidRoads = avoidMatches;
  }

  // 5. 施設寄り道（POI）
  if (/(コンビニ|セブン|ファミマ|ローソン).*(?:寄|立ち寄|経由|寄り道|行きた)/i.test(query) || /コンビニ/.test(query)) {
    constraints.poiCategory = 'convenience';
  } else if (/(ガソリンスタンド|GS|給油|エネオス|出光|シェル).*(?:寄|立ち寄|経由|寄り道|行きた|給油)/i.test(query) || /(ガソリンスタンド|GS|給油)/.test(query)) {
    constraints.poiCategory = 'gas_station';
  } else if (/(カフェ|スタバ|ドトール|喫茶店).*(?:寄|立ち寄|経由|寄り道|行きた)/i.test(query) || /(カフェ|スタバ)/.test(query)) {
    constraints.poiCategory = 'cafe';
  }

  return constraints;
}

export function parseByRules(text: string, userLocationName = '現在地'): ParsedRouteIntent {
  let query = text.trim();
  // 句読点や記号のトリム
  query = query.replace(/[。！？!?]+$/, '');

  // 1. 「なぜこのルートなのか？」の質問インテント判定 (why_route)
  const whyPatterns = /(なぜ|なんで|どうして|理由|何分違う|いつもの道と|何でこっち|なぜ迂回|迂回する理由)/;
  if (whyPatterns.test(query)) {
    return {
      intent: 'why_route',
      origin: userLocationName,
      destination: '',
      waypoints: [],
      rawQuery: query,
      explanation: '現在のルート選択理由を説明します'
    };
  }

  // 2. 「いつものルート」「通勤ルート」指定のインテント判定 (usual_route)
  const usualRoutes = getUsualRoutes();
  const usualKeyword = /(いつもの|定番|通勤|普段の|マイルート)/;
  if (usualKeyword.test(query)) {
    for (const r of usualRoutes) {
      if (query.includes(r.name) || query.includes(r.id) || (query.includes(r.origin.name.replace(/駅$/, '')) && query.includes(r.destination.name.replace(/駅$/, '')))) {
        return {
          intent: 'usual_route',
          origin: r.origin.name,
          destination: r.destination.name,
          waypoints: r.defaultWaypoints.map(w => w.name),
          rawQuery: query,
          targetUsualRouteId: r.id,
          explanation: `いつもの「${r.name}」を呼び出します`
        };
      }
    }
    if (usualRoutes.length > 0) {
      const defaultRoute = usualRoutes[0];
      return {
        intent: 'usual_route',
        origin: defaultRoute.origin.name,
        destination: defaultRoute.destination.name,
        waypoints: defaultRoute.defaultWaypoints.map(w => w.name),
        rawQuery: query,
        targetUsualRouteId: defaultRoute.id,
        explanation: `いつもの「${defaultRoute.name}」を呼び出します`
      };
    }
  }

  // 制約条件の抽出 (Phase 3)
  const constraints = extractConstraints(query);

  let origin: string | undefined = undefined;
  let destination = '';
  let waypoints: string[] = [];

  // 制約キーワード（「右折を避けて」「コンビニに寄って」など）を取り除いて地名抽出を容易にする
  let cleanQuery = query
    .replace(/(?:右折.*(?:避けて|へらして|なしで|しない|きらい)|左折.*(?:優先で|メインで))/g, '')
    .replace(/(?:コンビニ|ガソリンスタンド|カフェ|GS).*(?:寄って|立ち寄って|寄り道して)/g, '')
    .replace(/(?:山手通り|明治通り|青山通り|甲州街道).*(?:経由で|通って|使って|避けて)/g, '')
    .replace(/^[、,\s　]+|[、,\s　]+$/g, '');

  // 3. 経由地抽出（「〜経由」「〜を通って」「〜に寄って」を含む場合）
  const viaMatch = cleanQuery.match(/(.+?)(?:経由で|を経由して|経由|を通って|に寄って)(.*)/i);
  if (viaMatch) {
    const beforeVia = viaMatch[1].trim();
    const afterVia = viaMatch[2].trim();

    if (afterVia) {
      const fromMatch = beforeVia.match(/(?:(.+?)(?:から|発|を出発して))?[\s　]*(.+)$/);
      if (fromMatch) {
        origin = fromMatch[1]?.trim();
        const wp = fromMatch[2]?.trim();
        if (wp) waypoints.push(wp);
      } else {
        waypoints.push(beforeVia);
      }
      destination = afterVia.replace(/(まで|へ|に行きたい|へ行きたい|へ案内して|へ向かう|行き)$/, '').trim();
    } else {
      const parts = beforeVia.split(/[、,，\s　]+/);
      if (parts.length >= 2) {
        const potentialWaypoint = parts[parts.length - 1].trim();
        const remainingQuery = parts.slice(0, parts.length - 1).join(' ');
        waypoints.push(potentialWaypoint);

        const fromTo = remainingQuery.match(/^(?:(.+?)(?:から|発|を出発して))?[\s　]*(.+)$/);
        if (fromTo) {
          if (fromTo[1]) origin = fromTo[1].trim();
          destination = fromTo[2].replace(/(まで|へ|に行きたい|へ行きたい|へ案内して|へ向かう|行き)$/, '').trim();
        } else {
          destination = remainingQuery;
        }
      } else {
        const fromTo = beforeVia.match(/^(?:(.+?)(?:から|発|を出発して))?[\s　]*(.+)$/);
        if (fromTo) {
          if (fromTo[1]) origin = fromTo[1].trim();
          destination = fromTo[2].replace(/(まで|へ|に行きたい|へ行きたい|へ案内して|へ向かう|行き)$/, '').trim();
        }
      }
    }
  }

  // 4. 経由地がない場合の「AからBまで」「AからBへ」「AからB」
  if (!destination) {
    const fromToMatch = cleanQuery.match(/^(?:(.+?)(?:から|発|を出発して))[\s　]*(.+)$/i);
    if (fromToMatch) {
      origin = fromToMatch[1].trim();
      destination = fromToMatch[2].replace(/(まで|へ|に行きたい|へ行きたい|へ案内して|へ向かう|行き)$/, '').trim();
    }
  }

  // 5. 矢印記法 「A -> B」「A → B」
  if (!destination) {
    const arrowMatch = cleanQuery.match(/^(.+?)[\s　]*(?:->|→|ー>|to)[\s　]*(.+?)$/i);
    if (arrowMatch) {
      origin = arrowMatch[1].trim();
      destination = arrowMatch[2].trim();
    }
  }

  // 6. スペース区切り 「東京駅 渋谷駅」
  if (!destination) {
    const spaceTokens = cleanQuery.split(/[\s　]+/);
    if (spaceTokens.length === 2) {
      origin = spaceTokens[0].trim();
      destination = spaceTokens[1].trim();
    }
  }

  // 7. 単一目的地 「〜まで」「〜へ」「〜に行きたい」「東京タワー」
  if (!destination) {
    destination = cleanQuery.replace(/(まで|へ|に行きたい|へ行きたい|へ案内して|へ向かって|に向かう|行き)$/, '').trim();
  }

  // 出発地がない場合はデフォルト現在地
  if (!origin || origin === 'ここ' || origin === '現在地' || origin === '今いる場所') {
    origin = userLocationName;
  }

  // クリーニング
  origin = origin.replace(/^(ここ|現在地|今いる場所)$/, userLocationName).trim();
  origin = origin.replace(/(から|発|を出発して)$/, '').trim();
  destination = destination.replace(/^(へ|まで|に)/, '').replace(/(まで|へ|に行きたい|へ案内して|へ向かう|行き)$/, '').trim();

  // waypointsのクリーニング
  waypoints = waypoints
    .map(w => w.replace(/^(へ|まで|に)/, '').replace(/(経由|を通って|寄って)$/, '').trim())
    .filter(w => w.length > 0 && w !== origin && w !== destination);

  return {
    intent: 'route_search',
    origin,
    destination,
    waypoints,
    rawQuery: query,
    constraints,
    explanation: `${origin}から${destination}へのルートを検索します${waypoints.length > 0 ? `（経由地: ${waypoints.join('・')}）` : ''}`
  };
}

export async function parseRouteIntent(query: string, userLocationName = '現在地'): Promise<ParsedRouteIntent> {
  const apiKey = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_GEMINI_API_KEY : undefined;

  if (!apiKey) {
    return parseByRules(query, userLocationName);
  }

  try {
    const prompt = `
あなたはカーナビゲーションの意図解析AIです。
ユーザーの発話から intent, origin, destination, waypoints, constraints を抽出し、JSON形式のみで返してください。
制約 (constraints) の項目:
- avoidRightTurns: boolean (右折回避、左折優先)
- preferRoads: ["山手通り", "青山通り", など]
- avoidRoads: ["明治通り", など]
- poiCategory: "convenience" | "gas_station" | "cafe" | null

ユーザー発話: "${query}"

出力フォーマット（JSONのみ）:
{
  "intent": "route_search" | "usual_route" | "why_route",
  "origin": "string または null",
  "destination": "string または null",
  "waypoints": ["string"],
  "constraints": {
    "avoidRightTurns": boolean,
    "preferRoads": ["string"],
    "avoidRoads": ["string"],
    "poiCategory": "convenience" | "gas_station" | "cafe" | null
  }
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
      const textContent = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (textContent) {
        const parsed = JSON.parse(textContent);
        if (parsed.intent === 'why_route') {
          return {
            intent: 'why_route',
            origin: userLocationName,
            destination: '',
            waypoints: [],
            rawQuery: query,
            explanation: 'ルート変更の理由を説明します'
          };
        }
        if (parsed.intent === 'usual_route') {
          return parseByRules(query, userLocationName);
        }
        return {
          intent: parsed.intent || 'route_search',
          origin: parsed.origin || userLocationName,
          destination: parsed.destination || query,
          waypoints: parsed.waypoints || [],
          rawQuery: query,
          constraints: parsed.constraints || extractConstraints(query),
          explanation: `${parsed.origin || userLocationName}から${parsed.destination}へのルートです`
        };
      }
    }
  } catch (error) {
    console.warn('[CoNavi] Gemini parse failed, falling back to rule parser:', error);
  }

  return parseByRules(query, userLocationName);
}
