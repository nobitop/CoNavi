import React from 'react';
import { Navigation, Compass, Crosshair, Star, ShieldAlert, Volume2, VolumeX } from 'lucide-react';

interface HeaderProps {
  onLocateUser: () => void;
  isLocating: boolean;
  isOnline: boolean;
  onOpenUsualRoutes: () => void;
  onOpenTrafficSimulator: () => void;
  hasActiveIncidents: boolean;
  isTtsMuted: boolean;
  onToggleTtsMute: () => void;
}

export const Header: React.FC<HeaderProps> = ({ 
  onLocateUser, 
  isLocating, 
  isOnline,
  onOpenUsualRoutes,
  onOpenTrafficSimulator,
  hasActiveIncidents,
  isTtsMuted,
  onToggleTtsMute
}) => {
  return (
    <header className="header-bar hud-glass">
      <div className="brand-title">
        <div className="brand-logo">
          <Navigation size={18} />
        </div>
        <div className="brand-text">CoNavi</div>
        <span className="brand-badge">PRO</span>
      </div>

      <div className="header-actions-row">
        {/* いつものルートボタン */}
        <button 
          className="hud-btn header-action-btn"
          onClick={onOpenUsualRoutes}
          title="登録済みのいつものルート"
        >
          <Star size={14} style={{ color: '#FCD34D', fill: '#FCD34D' }} />
          <span>いつものルート</span>
        </button>

        {/* 交通状況シミュレータボタン */}
        <button 
          className={`hud-btn header-action-btn ${hasActiveIncidents ? 'traffic-active-btn' : ''}`}
          onClick={onOpenTrafficSimulator}
          title="交通事象シミュレータ"
        >
          <ShieldAlert size={14} style={{ color: hasActiveIncidents ? 'var(--color-rose)' : 'var(--color-cyan)' }} />
          <span>交通状況</span>
          {hasActiveIncidents && <span className="active-dot" />}
        </button>
      </div>

      <div className="header-status">
        {/* 音声ガイダンス ON/OFF */}
        <button
          className={`hud-btn tts-mute-btn ${isTtsMuted ? 'muted' : ''}`}
          onClick={onToggleTtsMute}
          title={isTtsMuted ? '音声ガイダンスをONにする' : '音声ガイダンスをミュート'}
          style={{ padding: '8px 10px' }}
        >
          {isTtsMuted ? (
            <VolumeX size={15} style={{ color: 'var(--text-muted)' }} />
          ) : (
            <Volume2 size={15} style={{ color: 'var(--color-cyan)' }} />
          )}
        </button>

        <div className="status-indicator">
          <span className="pulse-dot" style={{ backgroundColor: isOnline ? 'var(--color-emerald)' : 'var(--color-rose)' }} />
          <span>{isOnline ? 'Online / AI Ready' : 'Offline'}</span>
        </div>

        <button 
          className="hud-btn" 
          onClick={onLocateUser} 
          disabled={isLocating}
          title="現在地を取得"
          style={{ padding: '8px 12px', fontSize: '12px' }}
        >
          <Crosshair size={14} className={isLocating ? 'spin' : ''} style={{ color: 'var(--color-cyan)' }} />
          <span>{isLocating ? '取得中...' : '現在地'}</span>
        </button>
      </div>
    </header>
  );
};
