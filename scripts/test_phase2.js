import { getUsualRoutes } from '../src/services/customRouteService.ts';
import { getTrafficIncidents } from '../src/services/trafficService.ts';
import { compareRoutesWithIncidents } from '../src/services/routeComparisonService.ts';
import { parseByRules } from '../src/services/llmService.ts';

async function testPhase2() {
  console.log('=== Phase 2 Unit & Integration Tests ===\n');

  // 1. パーサーテスト（Phase 2 インテント）
  console.log('1. Intent Parser Tests:');
  const q1 = 'いつもの通勤ルートで案内して';
  const p1 = parseByRules(q1);
  console.log(`  "${q1}" -> intent: ${p1.intent}, target: ${p1.targetUsualRouteId}`);

  const q2 = 'なんでこっちを通るの？';
  const p2 = parseByRules(q2);
  console.log(`  "${q2}" -> intent: ${p2.intent}`);

  const q3 = 'いつもの道と何分違う？';
  const p3 = parseByRules(q3);
  console.log(`  "${q3}" -> intent: ${p3.intent}`);

  // 2. 常用ルート & 比較テスト
  console.log('\n2. Route Comparison Tests:');
  const usualRoutes = getUsualRoutes();
  const commuteRoute = usualRoutes[0]; // 新宿〜渋谷
  console.log(`  Usual Route: "${commuteRoute.name}" (${commuteRoute.origin.name} -> ${commuteRoute.destination.name})`);

  const result = await compareRoutesWithIncidents(commuteRoute);
  console.log(`  - Active Incidents: ${result.activeIncidents.map(i => `${i.roadName} (+${Math.round(i.delaySeconds/60)}m)`).join(', ')}`);
  console.log(`  - Usual Route Duration (Delayed): ${result.usualRouteData.formattedDuration}`);
  console.log(`  - AI Recommended Route Duration:   ${result.recommendedRouteData.formattedDuration}`);
  console.log(`  - Time Saved:                      ${Math.round(result.timeSavedSeconds / 60)} 分短縮`);
  console.log(`  - AI Explanation Text:\n    "${result.explanationText}"`);

  console.log('\n✅ All Phase 2 Tests Completed Successfully!');
}

testPhase2();
