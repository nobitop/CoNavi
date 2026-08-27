import { UsualRouteProfile, TrafficIncident, RouteData } from '../types/navigation';

/**
 * ルート変更理由の自然言語説明生成サービス (LLM / Smart Fallback)
 */

function formatMinutes(seconds: number): string {
  const mins = Math.round(seconds / 60);
  return `${mins}分`;
}

// 高精度なルールベース説明文生成（オフライン / 高速 / フォールバック）
function generateRuleBasedExplanation(
  usualProfile: UsualRouteProfile,
  incidents: TrafficIncident[],
  timeSavedSeconds: number,
  recommendedRoute: RouteData
): string {
  const primaryIncident = incidents[0];
  const savedMin = Math.round(timeSavedSeconds / 60);

  if (!primaryIncident) {
    return `交通状況を分析した結果、通常よりも所要時間を短縮できる別ルートが見つかりました（約${savedMin}分短縮）。`;
  }

  const incidentDesc = primaryIncident.type === 'accident'
    ? `事故渋滞（+${Math.round(primaryIncident.delaySeconds / 60)}分遅延）`
    : primaryIncident.type === 'construction'
    ? `工事による車線規制（+${Math.round(primaryIncident.delaySeconds / 60)}分遅延）`
    : `混雑渋滞（+${Math.round(primaryIncident.delaySeconds / 60)}分遅延）`;

  // 迂回ルートの主要道路名を抽出
  const altRoads = Array.from(new Set(
    recommendedRoute.steps
      .map(s => s.name)
      .filter(n => n && n !== '一般道' && !usualProfile.primaryRoadNames.includes(n))
  ));
  const viaRoadName = altRoads.length > 0 ? `${altRoads[0]}経由の` : '';

  if (savedMin > 0) {
    return `本日はいつもの${primaryIncident.roadName}（${primaryIncident.locationName}）で${incidentDesc}が発生しているため、${viaRoadName}迂回ルートをご案内します。いつもの道より約${savedMin}分早く到着できます。`;
  } else {
    return `いつもの${primaryIncident.roadName}（${primaryIncident.locationName}）で${incidentDesc}が発生しています。混雑を回避できる${viaRoadName}迂回ルートを設定しました。`;
  }
}

export async function generateRouteExplanation(
  usualProfile: UsualRouteProfile,
  incidents: TrafficIncident[],
  timeSavedSeconds: number,
  recommendedRoute: RouteData
): Promise<string> {
  const apiKey = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_GEMINI_API_KEY : undefined;

  if (!apiKey || incidents.length === 0) {
    return generateRuleBasedExplanation(usualProfile, incidents, timeSavedSeconds, recommendedRoute);
  }

  try {
    const prompt = `
あなたはカーナビゲーションの親切で優秀なAIアシスタントです。
ドライバーに対し、「いつものルート」から「迂回ルート」へ変更する理由を、自然で丁寧かつ簡潔な日本語（2〜3文）で説明してください。

【情報】
- いつものルート名: ${usualProfile.name} (普段通る道路: ${usualProfile.primaryRoadNames.join(', ')})
- 発生している交通事象: ${incidents.map(i => `${i.roadName}（${i.locationName}）にて${i.description}（+${Math.round(i.delaySeconds / 60)}分遅延）`).join(', ')}
- 提案する迂回ルートの概要: ${recommendedRoute.summary}
- 短縮見込み時間: 約${Math.round(timeSavedSeconds / 60)}分短縮

【出力トーン】
安心感があり、なぜ変更するのか（原因・場所・メリット）が一目で伝わる車載音声風のトーン。解説文章のみを出力してください。
`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 200, temperature: 0.3 }
      })
    });

    if (response.ok) {
      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text && text.trim().length > 0) {
        return text.trim();
      }
    }
  } catch (error) {
    console.warn('[CoNavi] LLM explanation generation failed, using fallback:', error);
  }

  return generateRuleBasedExplanation(usualProfile, incidents, timeSavedSeconds, recommendedRoute);
}
