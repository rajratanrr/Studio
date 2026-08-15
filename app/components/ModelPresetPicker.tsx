'use client';

import { SKIN_TONE_CATEGORIES, BODY_TYPES, AGE_RANGES } from '@/lib/model-presets';

interface ModelPresetPickerProps {
  skinToneId: string;
  bodyTypeId: string;
  ageRangeId: string;
  onSkinToneChange: (id: string) => void;
  onBodyTypeChange: (id: string) => void;
  onAgeRangeChange: (id: string) => void;
  disabled?: boolean;
}

export default function ModelPresetPicker({
  skinToneId,
  bodyTypeId,
  ageRangeId,
  onSkinToneChange,
  onBodyTypeChange,
  onAgeRangeChange,
  disabled,
}: ModelPresetPickerProps) {
  return (
    <div>
      <label className="text-sm font-medium text-[var(--color-text-primary)] block mb-3">
        Model Preset
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Skin Tone */}
        <div>
          <label className="text-xs text-[var(--color-text-muted)] block mb-1.5">
            Skin Tone
          </label>
          <select
            value={skinToneId}
            onChange={(e) => onSkinToneChange(e.target.value)}
            disabled={disabled}
            className="select-styled disabled:opacity-50"
          >
            {SKIN_TONE_CATEGORIES.map(category => (
              <optgroup key={category.label} label={category.label}>
                {category.tones.map(tone => (
                  <option key={tone.id} value={tone.id}>
                    {tone.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          {/* Visual skin tone indicator */}
          <div className="flex gap-1.5 mt-2">
            {SKIN_TONE_CATEGORIES[0].tones.map(tone => (
              <button
                key={tone.id}
                onClick={() => !disabled && onSkinToneChange(tone.id)}
                disabled={disabled}
                title={tone.label}
                className={`
                  w-7 h-7 rounded-full border-2 transition-all duration-200
                  ${skinToneId === tone.id
                    ? 'border-[var(--color-accent)] scale-110 shadow-[0_0_8px_rgba(212,168,83,0.4)]'
                    : 'border-transparent hover:border-[var(--color-border-hover)] hover:scale-105'
                  }
                  ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}
                `}
                style={{ backgroundColor: tone.hex }}
              />
            ))}
          </div>
        </div>

        {/* Body Type */}
        <div>
          <label className="text-xs text-[var(--color-text-muted)] block mb-1.5">
            Body Type
          </label>
          <select
            value={bodyTypeId}
            onChange={(e) => onBodyTypeChange(e.target.value)}
            disabled={disabled}
            className="select-styled disabled:opacity-50"
          >
            {BODY_TYPES.map(bt => (
              <option key={bt.id} value={bt.id}>
                {bt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Age Range */}
        <div>
          <label className="text-xs text-[var(--color-text-muted)] block mb-1.5">
            Age Range
          </label>
          <select
            value={ageRangeId}
            onChange={(e) => onAgeRangeChange(e.target.value)}
            disabled={disabled}
            className="select-styled disabled:opacity-50"
          >
            {AGE_RANGES.map(ar => (
              <option key={ar.id} value={ar.id}>
                {ar.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
