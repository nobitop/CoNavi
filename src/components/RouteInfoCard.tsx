import React, { useState } from 'react';
import { RouteData } from '../types/navigation';
import { Clock, MapPin, Navigation, ChevronDown, ChevronUp, X, Sparkles, Shield, Store, Fuel, Coffee } from 'lucide-react';
import { StepList } from './StepList';

interface RouteInfoCardProps {
  routeData: RouteData;
  onClose: () => void;
  onStartNavigation: () => void;
}

export const RouteInfoCard: React.FC<RouteInfoCardProps> = ({ 
  routeData, 
  onClose,
  onStartNavigation
}) => {
  const [showSteps, setShowSteps] = useState(false);

  const { appliedBadges, constraintMetrics } = routeData;

  return (
    <div className="route-info-card hud-glass">
      {/* Header */}
      <div className="route-card-header">
        <div className="route-tag">
          <Sparkles size={13} style={{ color: 'var(--color-cyan)' }} />
          <span>{routeData.isAlternative ? '推奨迂回ルート' : '最適ルート'}</span>
        </div>
        <button className="route-close-btn" onClick={onClose} title="閉じる">
          <X size={16} />
        </button>
      </div>

      {/* Main ETA & Duration */}
      <div className="route-metrics-main">
        <div className="duration-display">
          <span className="duration-number">{routeData.formattedDuration}</span>
          <span className="duration-unit"></span>
        </div>
        <div className="arrival-distance-col">
          <div className="eta-badge">
            <Clock size={13} />
            <span>到着 {routeData.estimatedArrivalTime}</span>
          </div>
          <div className="distance-badge">
            <MapPin size={13} />
            <span>{routeData.formattedDistance}</span>
          </div>
        </div>
      </div>

      {/* Phase 3: Applied Constraints Badges */}
      {appliedBadges && appliedBadges.length > 0 && (
        <div className="constraints-badge-list">
          {appliedBadges.map((badge, idx) => (
            <span key={idx} className="constraint-chip">
              {badge}
            </span>
          ))}
        </div>
      )}

      {/* Route Path summary */}
      <div className="route-path-flow">
        <div className="path-node origin-node">
          <span className="node-icon">S</span>
          <span className="node-name">{routeData.origin.name}</span>
        </div>

        {routeData.waypoints.length > 0 && (
          <div className="path-waypoints-list">
            {routeData.waypoints.map((wp, idx) => (
              <div key={idx} className="path-node via-node">
                <span className="node-icon via-icon">W{idx + 1}</span>
                <span className="node-name">{wp.name}</span>
              </div>
            ))}
          </div>
        )}

        <div className="path-node dest-node">
          <span className="node-icon dest-icon">G</span>
          <span className="node-name">{routeData.destination.name}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="route-card-actions">
        <button 
          className="hud-btn hud-btn-primary start-nav-btn"
          onClick={onStartNavigation}
        >
          <Navigation size={18} fill="currentColor" />
          <span>案内スタート</span>
        </button>

        <button 
          className="hud-btn steps-toggle-btn"
          onClick={() => setShowSteps(!showSteps)}
        >
          <span>交差点案内</span>
          {showSteps ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {/* Turn-by-turn Step List */}
      {showSteps && <StepList steps={routeData.steps} />}
    </div>
  );
};
