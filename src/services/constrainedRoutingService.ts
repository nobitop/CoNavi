import { 
  LocationPoint, 
  RouteData, 
  RouteConstraints, 
  ConstrainedRouteData, 
  ConstraintMetrics, 
  RouteStep 
} from '../types/navigation';
import { calculateRoute } from './routingService';
import { getRoadWaypoints, getBypassWaypoints } from './roadNetworkService';
import { findAlongRoutePoi } from './poiService';

/**
 * 右折回数をカウントする関数
 */
function countRightTurns(steps: RouteStep[]): number {
  return steps.filter(s => 
    s.modifier === 'right' || 
    s.modifier === 'slight right' || 
    s.modifier === 'sharp right' ||
    s.instruction.includes('右折') ||
    s.instruction.includes('右方向')
  ).length;
}

/**
 * 細かな自然言語制約を適用したルート探索
 */
export async function calculateConstrainedRoute(
  origin: LocationPoint,
  dest: LocationPoint,
  explicitWaypoints: LocationPoint[] = [],
  constraints: RouteConstraints = {}
): Promise<ConstrainedRouteData> {
  // 1. 基準（通常）ルートの計算
  const baselineRoute = await calculateRoute([origin, ...explicitWaypoints, dest]);
  const originalRightTurns = countRightTurns(baselineRoute.steps);

  const waypointsToInsert: LocationPoint[] = [...explicitWaypoints];
  const appliedBadges: string[] = [];
  const appliedPreferRoads: string[] = [];
  const appliedAvoidRoads: string[] = [];
  let attachedPoi = undefined;

  // 2. 特定道路の指定（Prefer Roads）
  if (constraints.preferRoads && constraints.preferRoads.length > 0) {
    for (const road of constraints.preferRoads) {
      const roadWps = getRoadWaypoints(road, origin, dest);
      if (roadWps.length > 0) {
        waypointsToInsert.push(...roadWps);
        appliedPreferRoads.push(road);
        appliedBadges.push(`🛣️ ${road}経由`);
      }
    }
  }

  // 3. 特定道路の回避（Avoid Roads）
  if (constraints.avoidRoads && constraints.avoidRoads.length > 0) {
    for (const road of constraints.avoidRoads) {
      const bypassWps = getBypassWaypoints(road, origin, dest);
      if (bypassWps.length > 0) {
        waypointsToInsert.push(...bypassWps);
        appliedAvoidRoads.push(road);
        appliedBadges.push(`🚫 ${road}回避`);
      }
    }
  }

  // 4. 施設寄り道（POI）
  if (constraints.poiCategory) {
    const poi = findAlongRoutePoi(origin, dest, constraints.poiCategory, constraints.poiName);
    if (poi) {
      // 経由地の先頭にPOIを挿入
      waypointsToInsert.unshift(poi);
      attachedPoi = poi;
      const catLabel = poi.category === 'convenience' ? 'コンビニ' : poi.category === 'gas_station' ? 'GS' : 'カフェ';
      appliedBadges.push(`🏪 ${poi.name} (+3分)`);
    }
  }

  // 5. 右折回避（Avoid Right Turns / 左折優先）
  let finalWaypoints = waypointsToInsert;
  if (constraints.avoidRightTurns) {
    // 右折を避けるためのバイパスウェイポイントを探索（都心では山手通りや大通り外回りが有効）
    if (appliedPreferRoads.length === 0) {
      const safeWps = getRoadWaypoints('山手通り', origin, dest);
      if (safeWps.length > 0) {
        finalWaypoints = [...safeWps, ...waypointsToInsert];
      }
    }
  }

  // 6. 制約適用後のルート計算
  const candidatePoints = [origin, ...finalWaypoints, dest];
  const constrainedRoute = await calculateRoute(candidatePoints);
  const optimizedRightTurns = countRightTurns(constrainedRoute.steps);

  if (constraints.avoidRightTurns) {
    appliedBadges.unshift(`🛡️ 右折回避 (右折: ${optimizedRightTurns}回)`);
  }

  const constraintMetrics: ConstraintMetrics = {
    originalRightTurns,
    optimizedRightTurns,
    appliedPreferRoads,
    appliedAvoidRoads,
    attachedPoi
  };

  return {
    ...constrainedRoute,
    constraints,
    constraintMetrics,
    appliedBadges
  };
}
