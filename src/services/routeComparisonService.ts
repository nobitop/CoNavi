import { UsualRouteProfile, RouteComparisonResult, RouteData, LocationPoint } from '../types/navigation';
import { calculateRoute } from './routingService';
import { checkRouteIncidents } from './trafficService';
import { generateRouteExplanation } from './llmExplanationService';

/**
 * 常用ルートと最適迂回ルートの差分比較アナライザー
 */

export async function compareRoutesWithIncidents(
  usualProfile: UsualRouteProfile
): Promise<RouteComparisonResult> {
  // 1. いつものルート（平常時）の探索
  const usualPoints: LocationPoint[] = [
    usualProfile.origin,
    ...usualProfile.defaultWaypoints,
    usualProfile.destination
  ];

  const usualRouteNormalData = await calculateRoute(usualPoints);

  // 2. ルート上の交通事象をチェック
  const incidents = checkRouteIncidents(usualRouteNormalData, usualProfile.primaryRoadNames);

  // 3. 遅延時間の計算
  const totalDelaySeconds = incidents.reduce((sum, inc) => sum + inc.delaySeconds, 0);

  // 渋滞適用後のいつものルートデータ
  const usualRouteData: RouteData = {
    ...usualRouteNormalData,
    durationSeconds: usualRouteNormalData.durationSeconds + totalDelaySeconds,
    formattedDuration: `${Math.round((usualRouteNormalData.durationSeconds + totalDelaySeconds) / 60)}分`,
    hasDelay: totalDelaySeconds > 0,
    delaySeconds: totalDelaySeconds,
    estimatedArrivalTime: calculateArrivalTime(usualRouteNormalData.durationSeconds + totalDelaySeconds)
  };

  // 4. AI提案迂回ルートの探索（経由地なしの最短ルート、または別軸ウェイポイント）
  let recommendedRouteData: RouteData;
  if (incidents.length > 0) {
    // 経由地を外したダイレクトルートを探索
    recommendedRouteData = await calculateRoute([usualProfile.origin, usualProfile.destination]);
    recommendedRouteData.isAlternative = true;
  } else {
    // 渋滞がない場合はいつものルートがそのまま推奨
    recommendedRouteData = { ...usualRouteNormalData };
  }

  // 5. 短縮時間・距離差の算出
  const timeSavedSeconds = Math.max(0, usualRouteData.durationSeconds - recommendedRouteData.durationSeconds);
  const distanceDiffMeters = recommendedRouteData.distanceMeters - usualRouteData.distanceMeters;

  // 6. 自然言語説明文の生成
  const explanationText = await generateRouteExplanation(
    usualProfile,
    incidents,
    timeSavedSeconds,
    recommendedRouteData
  );

  return {
    usualProfile,
    usualRouteData,
    usualRouteNormalData,
    recommendedRouteData,
    activeIncidents: incidents,
    timeSavedSeconds,
    distanceDiffMeters,
    explanationText,
    selectedRouteType: 'recommended'
  };
}

function calculateArrivalTime(durationSeconds: number): string {
  const now = new Date();
  const arrivalDate = new Date(now.getTime() + durationSeconds * 1000);
  const hours = String(arrivalDate.getHours()).padStart(2, '0');
  const minutes = String(arrivalDate.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}
