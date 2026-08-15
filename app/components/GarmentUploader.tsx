'use client';

import { useCallback, useState, useRef } from 'react';
import { Upload, X, ImageIcon } from 'lucide-react';

interface GarmentUploaderProps {
  onFileSelected: (file: File, previewUrl: string) => void;
  currentPreview?: string | null;
  onClear: () => void;
}

export default function GarmentUploader({ onFileSelected, currentPreview, onClear }: GarmentUploaderProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const MAX_SIZE_MB = 10;
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

  const validateAndProcess = useCallback((file: File) => {
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please upload a JPG, PNG, or WebP image.');
      return;
    }

    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`File is too large. Maximum size is ${MAX_SIZE_MB}MB.`);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    onFileSelected(file, previewUrl);
  }, [onFileSelected]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) validateAndProcess(file);
  }, [validateAndProcess]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) validateAndProcess(file);
  }, [validateAndProcess]);

  if (currentPreview) {
    return (
      <div className="relative">
        <div className="glass-panel p-4">
          <div className="flex items-start gap-4">
            <div className="relative w-40 h-52 rounded-lg overflow-hidden border border-[var(--color-border)] flex-shrink-0">
              <img
                src={currentPreview}
                alt="Garment preview"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0 pt-1">
              <p className="text-[var(--color-text-primary)] font-medium text-sm mb-1">
                Garment uploaded
              </p>
              <p className="text-[var(--color-text-muted)] text-xs mb-4">
                Ready to generate try-on images
              </p>
              <button
                onClick={() => {
                  onClear();
                  if (inputRef.current) inputRef.current.value = '';
                }}
                className="btn-secondary text-xs flex items-center gap-1.5"
              >
                <X size={14} />
                Remove & upload different
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div
        className={`upload-zone p-10 text-center cursor-pointer ${isDragOver ? 'drag-over' : ''}`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp"
          onChange={handleInputChange}
          className="hidden"
        />
        <div className="relative z-10 flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[var(--color-accent-muted)] border border-[var(--color-border-accent)] flex items-center justify-center">
            {isDragOver ? (
              <ImageIcon size={28} className="text-[var(--color-accent)]" />
            ) : (
              <Upload size={28} className="text-[var(--color-accent)]" />
            )}
          </div>
          <div>
            <p className="text-[var(--color-text-primary)] font-medium mb-1">
              {isDragOver ? 'Drop your garment photo here' : 'Upload garment photo'}
            </p>
            <p className="text-[var(--color-text-muted)] text-sm">
              Drag & drop or click to browse · JPG, PNG, WebP · Max {MAX_SIZE_MB}MB
            </p>
            <p className="text-[var(--color-text-muted)] text-xs mt-2">
              Best results with flat-lay or ghost mannequin shots
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-3 px-4 py-2.5 rounded-lg bg-[var(--color-error)]/10 border border-[var(--color-error)]/20 text-[var(--color-error)] text-sm animate-fade-in-up">
          {error}
        </div>
      )}
    </div>
  );
}
