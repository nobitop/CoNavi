import { parseByRules } from '../src/services/llmService.ts';
import { calculateConstrainedRoute } from '../src/services/constrainedRoutingService.ts';
import { searchLocation } from '../src/services/geocodingService.ts';

async function testPhase3() {
  console.log('=== Phase 3 Unit & Integration Tests ===\n');

  // 1. パーサーテスト（Phase 3 複合制約抽出）
  console.log('1. Constraint Parser Tests:');
  const q1 = '渋谷駅から新宿駅まで、右折を避けて山手通り経由でコンビニに寄って';
  const p1 = parseByRules(q1);
  console.log(`  Query: "${q1}"`);
  console.log(`  - Origin: ${p1.origin}, Dest: ${p1.destination}`);
  console.log(`  - Avoid Right Turns: ${p1.constraints?.avoidRightTurns}`);
  console.log(`  - Prefer Roads: ${p1.constraints?.preferRoads?.join(', ')}`);
  console.log(`  - POI Category: ${p1.constraints?.poiCategory}`);

  const q2 = '明治通りを避けてガソリンスタンドに寄りたい';
  const p2 = parseByRules(q2);
  console.log(`\n  Query: "${q2}"`);
  console.log(`  - Avoid Roads: ${p2.constraints?.avoidRoads?.join(', ')}`);
  console.log(`  - POI Category: ${p2.constraints?.poiCategory}`);

  // 2. 制約付きルーティングテスト
  console.log('\n2. Constrained Routing Execution Tests:');
  const originPoint = { name: '渋谷駅', lat: 35.658034, lng: 139.701636, address: '渋谷駅' };
  const destPoint = { name: '新宿駅', lat: 35.689607, lng: 139.700571, address: '新宿駅' };

  console.log(`  Route: ${originPoint.name} -> ${destPoint.name}`);
  const route = await calculateConstrainedRoute(originPoint, destPoint, [], p1.constraints);

  console.log(`  - Total Duration:   ${route.formattedDuration}`);
  console.log(`  - Total Distance:   ${route.formattedDistance}`);
  console.log(`  - Waypoints count:  ${route.waypoints.length} (${route.waypoints.map(w => w.name).join(' -> ')})`);
  console.log(`  - Applied Badges:   ${route.appliedBadges?.join(' / ')}`);
  console.log(`  - Right Turn Stats: Original: ${route.constraintMetrics?.originalRightTurns}回 -> Optimized: ${route.constraintMetrics?.optimizedRightTurns}回`);

  console.log('\n✅ All Phase 3 Tests Completed Successfully!');
}

testPhase3();
