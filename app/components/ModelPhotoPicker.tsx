'use client';

import { Check } from 'lucide-react';
import { ModelPhoto } from '@/lib/model-store';

interface ModelPhotoPickerProps {
  photos: ModelPhoto[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

export default function ModelPhotoPicker({
  photos,
  selectedIds,
  onChange,
  disabled,
}: ModelPhotoPickerProps) {
  const toggle = (id: string) => {
    if (disabled) return;
    onChange(
      selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]
    );
  };

  const selectAll = () => !disabled && onChange(photos.map((p) => p.id));
  const clearAll = () => !disabled && onChange([]);

  if (photos.length === 0) {
    return (
      <p className="text-sm text-[var(--color-text-muted)]">
        This model has no photos yet. Edit the model to add pose photos.
      </p>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <label className="text-sm font-medium text-[var(--color-text-primary)]">
          Select the model’s photos to dress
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

      <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
        {photos.map((photo) => {
          const isSelected = selectedIds.includes(photo.id);
          return (
            <button
              key={photo.id}
              onClick={() => toggle(photo.id)}
              disabled={disabled}
              className={`
                relative aspect-[3/4] rounded-xl overflow-hidden border-2 text-left transition-all duration-200
                ${isSelected
                  ? 'border-[var(--color-accent)] shadow-[0_0_16px_rgba(212,168,83,0.25)]'
                  : 'border-[var(--color-border)] hover:border-[var(--color-border-hover)]'
                }
                ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              `}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.imageDataUri} alt={photo.label} className="w-full h-full object-cover" />

              {/* Selection tick */}
              <span
                className={`
                  absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center border transition-all
                  ${isSelected
                    ? 'bg-[var(--color-accent)] border-[var(--color-accent)] text-[var(--color-text-inverse)]'
                    : 'bg-black/40 border-white/40 text-transparent'
                  }
                `}
              >
                <Check size={12} strokeWidth={3} />
              </span>

              {/* Label */}
              <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-gradient-to-t from-black/80 to-transparent text-[10px] font-medium text-white/90 truncate">
                {photo.label}
              </span>
            </button>
          );
        })}
      </div>

      {selectedIds.length > 0 && (
        <p className="mt-3 text-xs text-[var(--color-text-muted)]">
          {selectedIds.length} shot{selectedIds.length !== 1 ? 's' : ''} selected · Est. cost: $
          {(selectedIds.length * 0.075).toFixed(2)} · Est. time: ~{Math.ceil(selectedIds.length * 0.4)} min
        </p>
      )}
    </div>
  );
}
