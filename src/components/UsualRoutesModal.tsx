import React, { useState } from 'react';
import { UsualRouteProfile } from '../types/navigation';
import { getUsualRoutes, saveUsualRoute, deleteUsualRoute } from '../services/customRouteService';
import { Star, Route, MapPin, Trash2, Plus, X, ArrowRight, Clock, Navigation } from 'lucide-react';

interface UsualRoutesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectRoute: (profile: UsualRouteProfile) => void;
}

export const UsualRoutesModal: React.FC<UsualRoutesModalProps> = ({
  isOpen,
  onClose,
  onSelectRoute
}) => {
  const [routes, setRoutes] = useState<UsualRouteProfile[]>(getUsualRoutes());

  if (!isOpen) return null;

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    deleteUsualRoute(id);
    setRoutes(getUsualRoutes());
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-content hud-glass">
        <div className="modal-header">
          <div className="modal-title">
            <Star size={20} style={{ color: '#FCD34D', fill: '#FCD34D' }} />
            <span>「いつものルート」管理</span>
          </div>
          <button className="route-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p className="modal-desc">
            登録された常用ルートを選択すると、現在の交通状況（事故・渋滞）を瞬時に照会し、必要に応じて理由付きの迂回案内を行います。
          </p>

          <div className="usual-routes-list">
            {routes.map((r) => (
              <div 
                key={r.id} 
                className="usual-route-card"
                onClick={() => {
                  onSelectRoute(r);
                  onClose();
                }}
              >
                <div className="usual-card-header">
                  <div className="usual-route-name-row">
                    <Star size={14} style={{ color: '#FCD34D', fill: '#FCD34D' }} />
                    <span className="usual-route-title">{r.name}</span>
                  </div>
                  <div className="usual-tags">
                    {r.tags?.map((t, idx) => (
                      <span key={idx} className="usual-tag-chip">{t}</span>
                    ))}
                  </div>
                </div>

                <div className="usual-route-path">
                  <span className="loc-badge origin-badge">{r.origin.name}</span>
                  <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} />
                  {r.defaultWaypoints.length > 0 && (
                    <>
                      <span className="loc-badge via-badge">{r.defaultWaypoints[0].name}</span>
                      <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} />
                    </>
                  )}
                  <span className="loc-badge dest-badge">{r.destination.name}</span>
                </div>

                <div className="usual-card-footer">
                  <div className="usual-normal-stats">
                    <Clock size={12} />
                    <span>平常時: 約{Math.round(r.normalDurationSeconds / 60)}分</span>
                    <span style={{ margin: '0 4px' }}>•</span>
                    <span>主要道: {r.primaryRoadNames.join(', ')}</span>
                  </div>
                  <button className="hud-btn hud-btn-primary" style={{ padding: '6px 12px', fontSize: '11px' }}>
                    <Navigation size={12} fill="currentColor" />
                    <span>出発</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="modal-footer">
          <button className="hud-btn hud-btn-primary" onClick={onClose} style={{ padding: '8px 24px' }}>
            <span>閉じる</span>
          </button>
        </div>
      </div>
    </div>
  );
};
