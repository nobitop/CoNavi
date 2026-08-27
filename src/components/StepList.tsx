import React from 'react';
import { ArrowUp, ArrowUpLeft, ArrowUpRight, CornerDownLeft, CornerDownRight, Flag, Navigation } from 'lucide-react';
import { RouteStep } from '../types/navigation';

interface StepListProps {
  steps: RouteStep[];
}

export const StepList: React.FC<StepListProps> = ({ steps }) => {
  const getStepIcon = (step: RouteStep) => {
    const mod = step.modifier || '';
    const inst = step.instruction;

    if (inst.includes('出発')) return <Navigation size={16} />;
    if (inst.includes('到着')) return <Flag size={16} style={{ color: 'var(--color-rose)' }} />;
    if (mod.includes('left') || inst.includes('左')) return <CornerDownLeft size={16} />;
    if (mod.includes('right') || inst.includes('右')) return <CornerDownRight size={16} />;
    return <ArrowUp size={16} />;
  };

  return (
    <div className="step-list-panel">
      {steps.map((step, idx) => (
        <div key={idx} className="step-item">
          <div className="step-icon">
            {getStepIcon(step)}
          </div>
          <div className="step-content">
            <div className="step-instruction">{step.instruction}</div>
            <div className="step-distance">
              {step.distanceMeters > 0 && `${Math.round(step.distanceMeters)}m`}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
