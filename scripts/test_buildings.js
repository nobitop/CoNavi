import { searchLocation } from '../src/services/geocodingService.ts';

const testBuildings = [
  'サンシャイン60',
  '虎ノ門ヒルズ',
  '麻布台ヒルズ',
  '渋谷ヒカリエ',
  '東京ビッグサイト',
  '幕張メッセ',
  'あべのハルカス',
  '横浜ランドマークタワー',
  '東京ドームシティ',
  '明治神宮野球場',
  'ダイバーシティ東京',
  'パシフィコ横浜',
  'さいたまスーパーアリーナ',
  'ユニバーサルスタジオジャパン',
  '東京ディズニーランド'
];

async function run() {
  console.log('=== Testing Multi-Tier Geocoding on Buildings ===\n');
  let successCount = 0;

  for (const b of testBuildings) {
    const loc = await searchLocation(b);
    if (loc) {
      console.log(`✅ SUCCESS: "${b}" -> (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}) [${loc.address}]`);
      successCount++;
    } else {
      console.log(`❌ FAILED:  "${b}"`);
    }
  }

  console.log(`\nResult: ${successCount} / ${testBuildings.length} resolved successfully.`);
}

run();
