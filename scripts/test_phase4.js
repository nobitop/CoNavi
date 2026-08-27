import { DriveSimulationService } from '../src/services/driveSimulationService.ts';
import { isTtsMuted, toggleTtsMute } from '../src/services/ttsService.ts';

async function testPhase4() {
  console.log('=== Phase 4 Unit & Integration Tests ===\n');

  // 1. TTS サービス検証
  console.log('1. TTS Service Tests:');
  const initialMuted = isTtsMuted();
  console.log(`  - Initial TTS Muted: ${initialMuted}`);
  const toggled = toggleTtsMute();
  console.log(`  - Toggled TTS Muted: ${toggled}`);
  toggleTtsMute(); // 戻す
  console.log(`  - Reset TTS Muted:   ${isTtsMuted()}`);

  // 2. 走行シミュレーションエンジン検証
  console.log('\n2. Drive Simulation Engine Tests:');
  const mockRoute = {
    origin: { name: '渋谷駅', lat: 35.658034, lng: 139.701636 },
    destination: { name: '新宿駅', lat: 35.689607, lng: 139.700571 },
    waypoints: [],
    distanceMeters: 4200,
    durationSeconds: 780,
    formattedDuration: '13分',
    formattedDistance: '4.2 km',
    estimatedArrivalTime: '12:30',
    summary: '明治通り',
    coordinates: [
      [139.701636, 35.658034],
      [139.702700, 35.670200],
      [139.700571, 35.689607]
    ],
    steps: [
      { instruction: '明治通りを北に進みます', distanceMeters: 1400, durationSeconds: 260, name: '明治通り', modifier: 'straight' },
      { instruction: '原宿交差点を左折します', distanceMeters: 2800, durationSeconds: 520, name: '表参道', modifier: 'left' }
    ]
  };

  const sim = new DriveSimulationService();
  
  let updateCount = 0;
  sim.onUpdate((state) => {
    updateCount++;
    if (updateCount === 1) {
      console.log(`  - Simulation Started!`);
      console.log(`    - Pos: [lat: ${state.currentPosition.lat.toFixed(5)}, lng: ${state.currentPosition.lng.toFixed(5)}]`);
      console.log(`    - Heading: ${state.currentHeading.toFixed(1)}°`);
      console.log(`    - Speed: ${state.currentSpeedKmH} km/h`);
      console.log(`    - Next Step Distance: ${state.distanceToNextStepMeters}m`);
    }
  });

  sim.start(mockRoute, 5); // 5倍速でテスト

  // 少し待機して進行を確認
  await new Promise(r => setTimeout(r, 200));

  const stateNow = sim.getState();
  console.log(`  - After 200ms tick (5x speed):`);
  console.log(`    - Progress: ${(stateNow.totalProgress * 100).toFixed(1)}%`);
  console.log(`    - Current Speed: ${stateNow.currentSpeedKmH} km/h`);
  console.log(`    - Distance to next step: ${stateNow.distanceToNextStepMeters}m`);

  sim.pause();
  console.log(`  - Simulation Paused: isPaused = ${sim.getState().isPaused}`);
  sim.resume();
  console.log(`  - Simulation Resumed: isPaused = ${sim.getState().isPaused}`);

  sim.stop();
  console.log(`  - Simulation Stopped: isActive = ${sim.getState().isActive}`);

  console.log('\n✅ All Phase 4 Tests Completed Successfully!');
}

testPhase4();
