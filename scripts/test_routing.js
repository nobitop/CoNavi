import { parseByRules } from '../src/services/llmService.ts';
import { searchLocation } from '../src/services/geocodingService.ts';
import { calculateRoute } from '../src/services/routingService.ts';

async function testFullRoute(query) {
  console.log(`\nTesting Query: "${query}"`);
  const parsed = parseByRules(query);
  console.log('Parsed:', parsed);

  const originPoint = await searchLocation(parsed.origin || '現在地');
  const destPoint = await searchLocation(parsed.destination);
  const waypointPoints = [];
  for (const wp of parsed.waypoints) {
    const p = await searchLocation(wp);
    if (p) waypointPoints.push(p);
  }

  console.log('Origin Point:', originPoint);
  console.log('Waypoints:', waypointPoints);
  console.log('Destination Point:', destPoint);

  if (originPoint && destPoint) {
    const route = await calculateRoute([originPoint, ...waypointPoints, destPoint]);
    console.log('Calculated Route:', {
      origin: route.origin.name,
      destination: route.destination.name,
      waypoints: route.waypoints.map(w => w.name),
      duration: route.formattedDuration,
      distance: route.formattedDistance,
      eta: route.estimatedArrivalTime,
      stepsCount: route.steps.length
    });
  } else {
    console.error('Failed to resolve coordinates');
  }
}

async function run() {
  await testFullRoute('新宿駅からお台場海浜公園、六本木経由');
  await testFullRoute('東京駅からスカイツリーまで');
  await testFullRoute('秋葉原から横浜赤レンガ倉庫、川崎経由');
}

run();
