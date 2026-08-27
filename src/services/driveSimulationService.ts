import { RouteData, RouteStep, Coordinates, SimulationState } from '../types/navigation';

/**
 * ターンバイターン走行シミュレーションエンジン
 * 60fps 線形補間による車両移動、方位角計算、ステップ進行管理
 */

function distanceMeters(c1: Coordinates, c2: Coordinates): number {
  const R = 6371000;
  const dLat = (c2.lat - c1.lat) * Math.PI / 180;
  const dLng = (c2.lng - c1.lng) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(c1.lat * Math.PI / 180) * Math.cos(c2.lat * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function calculateBearing(c1: Coordinates, c2: Coordinates): number {
  const y = Math.sin((c2.lng - c1.lng) * Math.PI / 180) * Math.cos(c2.lat * Math.PI / 180);
  const x = Math.cos(c1.lat * Math.PI / 180) * Math.sin(c2.lat * Math.PI / 180) -
            Math.sin(c1.lat * Math.PI / 180) * Math.cos(c2.lat * Math.PI / 180) * Math.cos((c2.lng - c1.lng) * Math.PI / 180);
  const brng = Math.atan2(y, x) * 180 / Math.PI;
  return (brng + 360) % 360;
}

export class DriveSimulationService {
  private route: RouteData | null = null;
  private timerId: any = null;
  private state: SimulationState = {
    isActive: false,
    isPaused: false,
    speedMultiplier: 1,
    currentPosition: { lat: 0, lng: 0 },
    currentHeading: 0,
    currentStepIndex: 0,
    currentSpeedKmH: 45,
    distanceToNextStepMeters: 0,
    totalProgress: 0
  };

  private cumulativeDistances: number[] = [];
  private totalDistance: number = 0;
  private currentDistanceTraveled: number = 0;
  private announcedStepIndices: Set<number> = new Set();

  private onUpdateCallback?: (state: SimulationState) => void;
  private onStepApproachCallback?: (step: RouteStep, distanceMeters: number) => void;
  private onFinishCallback?: () => void;

  public start(route: RouteData, speedMultiplier: number = 1): void {
    this.stop();
    this.route = route;
    this.announcedStepIndices.clear();

    if (!route.coordinates || route.coordinates.length < 2) return;

    // 累積距離テーブルの構築
    this.cumulativeDistances = [0];
    let total = 0;
    for (let i = 0; i < route.coordinates.length - 1; i++) {
      const p1: Coordinates = { lat: route.coordinates[i][1], lng: route.coordinates[i][0] };
      const p2: Coordinates = { lat: route.coordinates[i+1][1], lng: route.coordinates[i+1][0] };
      const d = distanceMeters(p1, p2);
      total += d;
      this.cumulativeDistances.push(total);
    }
    this.totalDistance = total;
    this.currentDistanceTraveled = 0;

    const startPos: Coordinates = { lat: route.coordinates[0][1], lng: route.coordinates[0][0] };
    const nextPos: Coordinates = { lat: route.coordinates[1][1], lng: route.coordinates[1][0] };
    const initialHeading = calculateBearing(startPos, nextPos);

    this.state = {
      isActive: true,
      isPaused: false,
      speedMultiplier,
      currentPosition: startPos,
      currentHeading: initialHeading,
      currentStepIndex: 0,
      currentSpeedKmH: 40 * speedMultiplier,
      distanceToNextStepMeters: route.steps[0]?.distanceMeters || 300,
      totalProgress: 0
    };

    if (this.onUpdateCallback) this.onUpdateCallback(this.state);

    const intervalMs = 50; // 20fps更新
    this.timerId = setInterval(() => this.tick(intervalMs), intervalMs);
  }

  private tick(intervalMs: number): void {
    if (!this.route || !this.state.isActive || this.state.isPaused) return;

    // 移動距離の計算: 基準速度 40km/h (11.11m/s) * multiplier
    const baseSpeedMps = 15; 
    const stepDistance = baseSpeedMps * this.state.speedMultiplier * (intervalMs / 1000);
    this.currentDistanceTraveled += stepDistance;

    if (this.currentDistanceTraveled >= this.totalDistance) {
      // 目的地到着
      const lastCoord = this.route.coordinates[this.route.coordinates.length - 1];
      this.state.currentPosition = { lat: lastCoord[1], lng: lastCoord[0] };
      this.state.totalProgress = 1.0;
      this.state.isActive = false;
      this.state.currentSpeedKmH = 0;
      if (this.onUpdateCallback) this.onUpdateCallback(this.state);
      if (this.onFinishCallback) this.onFinishCallback();
      this.stop();
      return;
    }

    // 現在のセグメントインデックスを特定
    let segIdx = 0;
    while (segIdx < this.cumulativeDistances.length - 1 && this.cumulativeDistances[segIdx + 1] < this.currentDistanceTraveled) {
      segIdx++;
    }

    const segStartDist = this.cumulativeDistances[segIdx];
    const segEndDist = this.cumulativeDistances[segIdx + 1];
    const segLen = segEndDist - segStartDist;
    const segRatio = segLen > 0 ? (this.currentDistanceTraveled - segStartDist) / segLen : 0;

    const p1: Coordinates = { lat: this.route.coordinates[segIdx][1], lng: this.route.coordinates[segIdx][0] };
    const p2: Coordinates = { lat: this.route.coordinates[segIdx + 1][1], lng: this.route.coordinates[segIdx + 1][0] };

    // 線形補間座標
    const currentLat = p1.lat + (p2.lat - p1.lat) * segRatio;
    const currentLng = p1.lng + (p2.lng - p1.lng) * segRatio;
    const currentHeading = calculateBearing(p1, p2);

    // 現在ステップの特定
    let accumulatedStepDist = 0;
    let stepIdx = 0;
    for (let i = 0; i < this.route.steps.length; i++) {
      accumulatedStepDist += this.route.steps[i].distanceMeters;
      if (this.currentDistanceTraveled < accumulatedStepDist) {
        stepIdx = i;
        break;
      }
    }

    const currentStep = this.route.steps[stepIdx] || this.route.steps[this.route.steps.length - 1];
    const distToStepEnd = Math.max(0, accumulatedStepDist - this.currentDistanceTraveled);

    // 交差点接近イベントの発行（手前150m以内 かつ 未発話）
    if (distToStepEnd < 150 && !this.announcedStepIndices.has(stepIdx)) {
      this.announcedStepIndices.add(stepIdx);
      if (this.onStepApproachCallback && currentStep) {
        this.onStepApproachCallback(currentStep, distToStepEnd);
      }
    }

    this.state = {
      ...this.state,
      currentPosition: { lat: currentLat, lng: currentLng },
      currentHeading,
      currentStepIndex: stepIdx,
      currentSpeedKmH: Math.round((38 + Math.random() * 8) * this.state.speedMultiplier),
      distanceToNextStepMeters: Math.round(distToStepEnd),
      totalProgress: this.currentDistanceTraveled / this.totalDistance
    };

    if (this.onUpdateCallback) {
      this.onUpdateCallback(this.state);
    }
  }

  public pause(): void {
    this.state.isPaused = true;
    if (this.onUpdateCallback) this.onUpdateCallback(this.state);
  }

  public resume(): void {
    this.state.isPaused = false;
    if (this.onUpdateCallback) this.onUpdateCallback(this.state);
  }

  public stop(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.state.isActive = false;
    this.state.isPaused = false;
    if (this.onUpdateCallback) this.onUpdateCallback(this.state);
  }

  public setSpeedMultiplier(multiplier: number): void {
    this.state.speedMultiplier = multiplier;
    this.state.currentSpeedKmH = Math.round(42 * multiplier);
    if (this.onUpdateCallback) this.onUpdateCallback(this.state);
  }

  public onUpdate(callback: (state: SimulationState) => void): void {
    this.onUpdateCallback = callback;
  }

  public onStepApproach(callback: (step: RouteStep, distanceMeters: number) => void): void {
    this.onStepApproachCallback = callback;
  }

  public onFinish(callback: () => void): void {
    this.onFinishCallback = callback;
  }

  public getState(): SimulationState {
    return this.state;
  }
}

export const driveSimulationService = new DriveSimulationService();
