import React from 'react';
import { RouteData, SimulationState } from '../types/navigation';
import { 
  ArrowUp, 
  ArrowUpLeft, 
  ArrowUpRight, 
  ArrowLeft, 
  ArrowRight, 
  CornerUpLeft, 
  CornerUpRight,
  Play, 
  Pause, 
  FastForward, 
  X, 
  Gauge, 
  Navigation,
  Compass
} from 'lucide-react';

interface NavigationHudOverlayProps {
  routeData: RouteData;
  simulationState: SimulationState;
  onPause: () => void;
  onResume: () => void;
  onSetSpeed: (speed: number) => void;
  onStop: () => void;
}

export const NavigationHudOverlay: React.FC<NavigationHudOverlayProps> = ({
  routeData,
  simulationState,
  onPause,
  onResume,
  onSetSpeed,
  onStop
}) => {
  const currentStep = routeData.steps[simulationState.currentStepIndex] || routeData.steps[0];
  const nextStep = routeData.steps[simulationState.currentStepIndex + 1];

  const getDirectionArrow = (modifier?: string) => {
    switch (modifier) {
      case 'left':
        return <CornerUpLeft size={36} className="hud-arrow" />;
      case 'right':
        return <CornerUpRight size={36} className="hud-arrow" />;
      case 'slight left':
        return <ArrowUpLeft size={36} className="hud-arrow" />;
      case 'slight right':
        return <ArrowUpRight size={36} className="hud-arrow" />;
      case 'sharp left':
        return <ArrowLeft size={36} className="hud-arrow" />;
      case 'sharp right':
        return <ArrowRight size={36} className="hud-arrow" />;
      default:
        return <ArrowUp size={36} className="hud-arrow" />;
    }
  };

  return (
    <div className="navigation-hud-overlay hud-glass">
      {/* Turn-by-Turn Major Card */}
      <div className="hud-main-section">
        <div className="hud-arrow-box">
          {getDirectionArrow(currentStep?.modifier)}
        </div>

        <div className="hud-instruction-col">
          <div className="hud-distance-row">
            <span className="hud-distance-number">{simulationState.distanceToNextStepMeters}</span>
            <span className="hud-distance-unit">m先</span>
          </div>
          <div className="hud-step-text">
            {currentStep?.instruction || '道なりに進みます'}
          </div>
          {nextStep && (
            <div className="hud-next-step-hint">
              <span>次は: {nextStep.name || nextStep.instruction}</span>
            </div>
          )}
        </div>

        {/* Speed & Gauge Meter */}
        <div className="hud-speed-gauge">
          <div className="speed-number">{simulationState.currentSpeedKmH}</div>
          <div className="speed-unit">km/h</div>
          <div className="speed-progress-bar">
            <div 
              className="speed-progress-fill" 
              style={{ width: `${Math.min(100, (simulationState.currentSpeedKmH / 80) * 100)}%` }} 
            />
          </div>
        </div>
      </div>

      {/* Progress & Simulation Controls */}
      <div className="hud-bottom-controls">
        {/* Progress Bar */}
        <div className="hud-route-progress-bar">
          <div 
            className="hud-route-progress-fill" 
            style={{ width: `${Math.round(simulationState.totalProgress * 100)}%` }} 
          />
        </div>

        <div className="hud-buttons-row">
          <div className="hud-speed-toggles">
            <span className="control-label">倍速:</span>
            {[1, 2, 5].map((s) => (
              <button
                key={s}
                className={`hud-speed-btn ${simulationState.speedMultiplier === s ? 'active' : ''}`}
                onClick={() => onSetSpeed(s)}
              >
                {s}x
              </button>
            ))}
          </div>

          <div className="hud-playback-actions">
            {simulationState.isPaused ? (
              <button className="hud-btn hud-btn-primary" onClick={onResume} style={{ padding: '6px 14px' }}>
                <Play size={15} fill="currentColor" />
                <span>再開</span>
              </button>
            ) : (
              <button className="hud-btn" onClick={onPause} style={{ padding: '6px 14px' }}>
                <Pause size={15} />
                <span>一時停止</span>
              </button>
            )}

            <button className="hud-btn hud-stop-btn" onClick={onStop} style={{ padding: '6px 14px' }}>
              <X size={15} />
              <span>案内終了</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
