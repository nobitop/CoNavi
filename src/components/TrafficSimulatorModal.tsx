import React, { useState } from 'react';
import { TrafficIncident } from '../types/navigation';
import { getTrafficIncidents, toggleIncident, resetIncidents } from '../services/trafficService';
import { AlertTriangle, Construction, Flame, RefreshCw, X, Check, ShieldAlert } from 'lucide-react';

interface TrafficSimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onIncidentsChange: () => void;
}

export const TrafficSimulatorModal: React.FC<TrafficSimulatorModalProps> = ({
  isOpen,
  onClose,
  onIncidentsChange
}) => {
  const [incidents, setIncidents] = useState<TrafficIncident[]>(getTrafficIncidents());

  if (!isOpen) return null;

  const handleToggle = (id: string, currentActive: boolean) => {
    toggleIncident(id, !currentActive);
    setIncidents(getTrafficIncidents());
    onIncidentsChange();
  };

  const handleReset = () => {
    resetIncidents();
    setIncidents(getTrafficIncidents());
    onIncidentsChange();
  };

  const getIcon = (type: string) => {
    if (type === 'accident') return <AlertTriangle size={18} style={{ color: 'var(--color-rose)' }} />;
    if (type === 'construction') return <Construction size={18} style={{ color: 'var(--color-amber)' }} />;
    return <Flame size={18} style={{ color: 'var(--color-amber)' }} />;
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-content hud-glass">
        <div className="modal-header">
          <div className="modal-title">
            <ShieldAlert size={20} style={{ color: 'var(--color-cyan)' }} />
            <span>交通状況シミュレータ (Traffic Simulator)</span>
          </div>
          <button className="route-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p className="modal-desc">
            事故や工事規制の発生状態を切り替えて、「いつものルート」に対する迂回提案と自然言語理由説明の動作をテストできます。
          </p>

          <div className="incident-list">
            {incidents.map((inc) => (
              <div 
                key={inc.id} 
                className={`incident-item ${inc.isActive ? 'active' : 'inactive'}`}
                onClick={() => handleToggle(inc.id, inc.isActive)}
              >
                <div className="incident-icon-box">
                  {getIcon(inc.type)}
                </div>
                <div className="incident-info">
                  <div className="incident-road-name">
                    <span>{inc.roadName}</span>
                    <span className="incident-loc">（{inc.locationName}）</span>
                  </div>
                  <div className="incident-desc-row">
                    <span>{inc.description}</span>
                    <span className="incident-delay">+{Math.round(inc.delaySeconds / 60)}分遅延</span>
                  </div>
                </div>
                <div className="incident-toggle-switch">
                  <div className={`switch-pill ${inc.isActive ? 'on' : 'off'}`}>
                    {inc.isActive ? '発生中' : '解除中'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="modal-footer">
          <button className="hud-btn" onClick={handleReset} style={{ fontSize: '12px' }}>
            <RefreshCw size={14} />
            <span>初期状態にリセット</span>
          </button>
          <button className="hud-btn hud-btn-primary" onClick={onClose} style={{ padding: '8px 20px' }}>
            <span>閉じる</span>
          </button>
        </div>
      </div>
    </div>
  );
};
