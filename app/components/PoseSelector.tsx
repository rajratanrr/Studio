'use client';

import { POSE_PRESETS, PosePreset } from '@/lib/pose-presets';

interface PoseSelectorProps {
  selectedPoses: string[];
  onChange: (selectedIds: string[]) => void;
  disabled?: boolean;
}

export default function PoseSelector({ selectedPoses, onChange, disabled }: PoseSelectorProps) {
  const togglePose = (poseId: string) => {
    if (disabled) return;
    if (selectedPoses.includes(poseId)) {
      onChange(selectedPoses.filter(id => id !== poseId));
    } else {
      onChange([...selectedPoses, poseId]);
    }
  };

  const selectAll = () => {
    if (disabled) return;
    onChange(POSE_PRESETS.map(p => p.id));
  };

  const clearAll = () => {
    if (disabled) return;
    onChange([]);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <label className="text-sm font-medium text-[var(--color-text-primary)]">
          Select Poses
        </label>
        <div className="flex gap-2">
          <button
            onClick={selectAll}
            disabled={disabled}
            className="text-xs text-[var(--color-accent)] hover:text-[var(--color-accent-hover)] transition-colors disabled:opacity-50"
          >
            Select all
          </button>
          <span className="text-[var(--color-text-muted)] text-xs">·</span>
          <button
            onClick={clearAll}
            disabled={disabled}
            className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {POSE_PRESETS.map((pose: PosePreset) => {
          const isSelected = selectedPoses.includes(pose.id);
          return (
            <button
              key={pose.id}
              onClick={() => togglePose(pose.id)}
              disabled={disabled}
              className={`
                flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all duration-200
                ${isSelected
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-muted)] shadow-[0_0_20px_rgba(212,168,83,0.1)]'
                  : 'border-[var(--color-border)] bg-[var(--color-bg-card)] hover:border-[var(--color-border-hover)] hover:bg-[var(--color-bg-card-hover)]'
                }
                ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              `}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => {}}
                className="pose-checkbox"
                disabled={disabled}
                tabIndex={-1}
              />
              <span className="text-xl flex-shrink-0">{pose.icon}</span>
              <div className="min-w-0">
                <p className={`text-sm font-medium ${isSelected ? 'text-[var(--color-accent)]' : 'text-[var(--color-text-primary)]'}`}>
                  {pose.label}
                </p>
                <p className="text-xs text-[var(--color-text-muted)] truncate">
                  {pose.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {selectedPoses.length > 0 && (
        <p className="mt-3 text-xs text-[var(--color-text-muted)]">
          {selectedPoses.length} pose{selectedPoses.length !== 1 ? 's' : ''} selected · 
          Est. cost: ${(selectedPoses.length * 0.075).toFixed(2)} · 
          Est. time: ~{Math.ceil(selectedPoses.length * 0.4)} min
        </p>
      )}
    </div>
  );
}
