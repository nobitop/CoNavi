import React from 'react';
import { RouteComparisonResult } from '../types/navigation';
import { Sparkles, AlertTriangle, ArrowRight, CheckCircle2, Navigation, Clock, ShieldCheck, X } from 'lucide-react';

interface RouteComparisonCardProps {
  comparison: RouteComparisonResult;
  onSelectRoute: (type: 'recommended' | 'usual') => void;
  onClose: () => void;
  onStartNavigation: () => void;
}

export const RouteComparisonCard: React.FC<RouteComparisonCardProps> = ({
  comparison,
  onSelectRoute,
  onClose,
  onStartNavigation
}) => {
  const { usualProfile, usualRouteData, recommendedRouteData, activeIncidents, timeSavedSeconds, explanationText, selectedRouteType } = comparison;

  const isRecommended = selectedRouteType === 'recommended';
  const savedMinutes = Math.round(timeSavedSeconds / 60);

  return (
    <div className="route-comparison-card hud-glass">
      {/* Header */}
      <div className="comparison-header">
        <div className="comparison-badge">
          <Sparkles size={14} className="sparkle-icon" />
          <span>AI ルート変更理由の解説</span>
        </div>
        <button className="route-close-btn" onClick={onClose} title="閉じる">
          <X size={16} />
        </button>
      </div>

      {/* AI Explanation Banner */}
      <div className="explanation-banner">
        <div className="explanation-content">
          <p className="explanation-text">{explanationText}</p>
        </div>
      </div>

      {/* Incident Alert if any */}
      {activeIncidents.length > 0 && (
        <div className="incident-alert-strip">
          <AlertTriangle size={15} style={{ color: 'var(--color-rose)', flexShrink: 0 }} />
          <span>
            {activeIncidents.map(i => `${i.roadName}（${i.locationName}）: ${i.description} (+${Math.round(i.delaySeconds / 60)}分)`).join(' / ')}
          </span>
        </div>
      )}

      {/* Comparison Grid */}
      <div className="comparison-grid">
        {/* Recommended Route Card */}
        <div 
          className={`route-option-card ${isRecommended ? 'selected' : ''}`}
          onClick={() => onSelectRoute('recommended')}
        >
          <div className="option-header">
            <span className="option-tag recommended-tag">✨ AI推奨（迂回道）</span>
            {savedMinutes > 0 && (
              <span className="time-saved-badge">約{savedMinutes}分短縮</span>
            )}
          </div>
          <div className="option-metric-large">
            <span className="time-val cyan-glow">{recommendedRouteData.formattedDuration}</span>
            <span className="time-unit"></span>
          </div>
          <div className="option-sub-metrics">
            <span>到着 {recommendedRouteData.estimatedArrivalTime}</span>
            <span>{recommendedRouteData.formattedDistance}</span>
          </div>
          <div className="option-selection-indicator">
            {isRecommended ? (
              <span className="selected-indicator-text"><CheckCircle2 size={14} /> 選択中</span>
            ) : (
              <span className="unselected-text">タップして選択</span>
            )}
          </div>
        </div>

        {/* Usual Route Card */}
        <div 
          className={`route-option-card ${!isRecommended ? 'selected' : ''}`}
          onClick={() => onSelectRoute('usual')}
        >
          <div className="option-header">
            <span className="option-tag usual-tag">いつもの道（渋滞）</span>
          </div>
          <div className="option-metric-large">
            <span className="time-val red-text">{usualRouteData.formattedDuration}</span>
          </div>
          <div className="option-sub-metrics">
            <span>到着 {usualRouteData.estimatedArrivalTime}</span>
            <span>{usualRouteData.formattedDistance}</span>
          </div>
          <div className="option-selection-indicator">
            {!isRecommended ? (
              <span className="selected-indicator-text"><CheckCircle2 size={14} /> 選択中</span>
            ) : (
              <span className="unselected-text">タップして選択</span>
            )}
          </div>
        </div>
      </div>

      {/* Action Button */}
      <div className="comparison-actions">
        <button 
          className="hud-btn hud-btn-primary full-width"
          onClick={onStartNavigation}
        >
          <Navigation size={16} fill="currentColor" />
          <span>
            {isRecommended ? `推奨迂回ルートで案内開始（${savedMinutes > 0 ? `約${savedMinutes}分短縮` : '快適'})` : 'いつもの道で案内開始'}
          </span>
        </button>
      </div>
    </div>
  );
};
