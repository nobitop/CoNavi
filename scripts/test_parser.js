import { parseByRules } from '../src/services/llmService.ts';

const testCases = [
  '新宿駅からお台場海浜公園、六本木経由',
  '新宿駅からお台場海浜公園 六本木経由',
  '新宿駅から六本木経由でお台場海浜公園まで',
  '東京駅から渋谷駅まで',
  '東京駅からスカイツリーまで',
  '秋葉原駅からスカイツリーまで',
  '東京タワー',
  '秋葉原から横浜赤レンガ倉庫、川崎経由',
  '品川駅から羽田空港へ',
  '渋谷から新宿'
];

console.log('=== Running Parser Test Cases ===');
for (const tc of testCases) {
  const result = parseByRules(tc);
  console.log(`\nInput: "${tc}"`);
  console.log(`  Origin:      "${result.origin}"`);
  console.log(`  Destination: "${result.destination}"`);
  console.log(`  Waypoints:   ${JSON.stringify(result.waypoints)}`);
}
