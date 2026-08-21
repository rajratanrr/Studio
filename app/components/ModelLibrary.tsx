'use client';

import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Pencil, Trash2, X, ImagePlus, User, Check } from 'lucide-react';
import {
  StudioModel,
  ModelPhoto,
  SaveResult,
  newId,
  downscaleImage,
} from '@/lib/model-store';

interface ModelLibraryProps {
  models: StudioModel[];
  activeModelId: string | null;
  onSelect: (id: string | null) => void;
  onSave: (model: StudioModel) => SaveResult;
  onDelete: (id: string) => void;
  disabled?: boolean;
}

/** Suggested labels for the first few pose photos; falls back to "Shot N". */
const DEFAULT_PHOTO_LABELS = ['Front', 'Left 45°', 'Right Profile', 'Back', 'Detail'];

export default function ModelLibrary({
  models,
  activeModelId,
  onSelect,
  onSave,
  onDelete,
  disabled,
}: ModelLibraryProps) {
  const [editing, setEditing] = useState<StudioModel | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openNew = () => {
    setEditing(null);
    setIsOpen(true);
  };
  const openEdit = (model: StudioModel) => {
    setEditing(model);
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);

  return (
    <div className="glass-panel p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">Model Library</h3>
          <p className="text-xs text-[var(--color-text-muted)]">
            {models.length === 0
              ? 'Add a model to reuse the same face across photoshoots'
              : `${models.length} model${models.length !== 1 ? 's' : ''} · pick one to dress, or generate a fresh look`}
          </p>
        </div>
        <button
          onClick={openNew}
          disabled={disabled}
          className="btn-secondary text-xs flex items-center gap-1.5 disabled:opacity-50"
        >
          <Plus size={14} />
          Add Model
        </button>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-1">
        {/* "No model" option — generate a fresh look */}
        <button
          onClick={() => !disabled && onSelect(null)}
          disabled={disabled}
          className={`
            flex-shrink-0 w-28 rounded-xl border-2 p-3 flex flex-col items-center justify-center gap-2 text-center transition-all
            ${activeModelId === null
              ? 'border-[var(--color-accent)] bg-[var(--color-accent-muted)]'
              : 'border-[var(--color-border)] bg-[var(--color-bg-card)] hover:border-[var(--color-border-hover)]'
            }
            ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
          `}
          style={{ minHeight: '9rem' }}
        >
          <div className="w-12 h-12 rounded-full bg-[var(--color-bg-elevated)] flex items-center justify-center">
            <ImagePlus size={20} className="text-[var(--color-text-secondary)]" />
          </div>
          <span className="text-xs font-medium text-[var(--color-text-primary)]">Generate look</span>
          <span className="text-[10px] text-[var(--color-text-muted)]">No saved model</span>
        </button>

        {models.map((model) => {
          const isActive = model.id === activeModelId;
          return (
            <div
              key={model.id}
              className={`
                group relative flex-shrink-0 w-28 rounded-xl border-2 overflow-hidden transition-all
                ${isActive
                  ? 'border-[var(--color-accent)] shadow-[0_0_16px_rgba(212,168,83,0.25)]'
                  : 'border-[var(--color-border)] hover:border-[var(--color-border-hover)]'
                }
                ${disabled ? 'opacity-50' : ''}
              `}
              style={{ minHeight: '9rem' }}
            >
              <button
                onClick={() => !disabled && onSelect(isActive ? null : model.id)}
                disabled={disabled}
                className={`w-full h-full flex flex-col ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="relative w-full h-24 bg-[var(--color-bg-elevated)] flex items-center justify-center">
                  {model.photos[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={model.photos[0].imageDataUri}
                      alt={model.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={24} className="text-[var(--color-text-muted)]" />
                  )}
                  {isActive && (
                    <span className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-[var(--color-accent)] text-[var(--color-text-inverse)] flex items-center justify-center">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )}
                </div>
                <div className="p-2 text-left">
                  <p className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                    {model.name}
                  </p>
                  <p className="text-[10px] text-[var(--color-text-muted)] truncate">
                    {model.tag ? `#${model.tag} · ` : ''}
                    {model.photos.length} photo{model.photos.length !== 1 ? 's' : ''}
                  </p>
                </div>
              </button>

              {/* Hover controls */}
              {!disabled && (
                <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => openEdit(model)}
                    className="w-6 h-6 rounded-md bg-black/60 text-white/90 hover:bg-black/80 flex items-center justify-center"
                    title="Edit"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Delete model “${model.name}”? This cannot be undone.`)) {
                        onDelete(model.id);
                      }
                    }}
                    className="w-6 h-6 rounded-md bg-black/60 text-white/90 hover:bg-[var(--color-error)] flex items-center justify-center"
                    title="Delete"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {isOpen && (
        <ModelFormModal
          initial={editing}
          onCancel={close}
          onSave={(model) => {
            const res = onSave(model);
            // Parent handles auto-selecting the saved model (avoids stale state).
            if (res.ok) close();
            return res;
          }}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface ModelFormModalProps {
  initial: StudioModel | null;
  onCancel: () => void;
  onSave: (model: StudioModel) => SaveResult;
}

function ModelFormModal({ initial, onCancel, onSave }: ModelFormModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [tag, setTag] = useState(initial?.tag ?? '');
  const [photos, setPhotos] = useState<ModelPhoto[]>(initial?.photos ?? []);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const modelId = initial?.id ?? newId();

  const handleFiles = useCallback(
    async (files: FileList) => {
      setError(null);
      setIsProcessing(true);
      try {
        const added: ModelPhoto[] = [];
        // Read files sequentially — canvas work is cheap and keeps memory flat.
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          if (!file.type.startsWith('image/')) continue;
          const dataUri = await downscaleImage(file);
          const idx = photos.length + added.length;
          added.push({
            id: newId(),
            label: DEFAULT_PHOTO_LABELS[idx] ?? `Shot ${idx + 1}`,
            imageDataUri: dataUri,
          });
        }
        if (added.length === 0) {
          setError('Please choose image files (JPG, PNG, or WebP).');
        } else {
          setPhotos((prev) => [...prev, ...added]);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not process those images.');
      } finally {
        setIsProcessing(false);
        if (inputRef.current) inputRef.current.value = '';
      }
    },
    [photos.length]
  );

  const updateLabel = (id: string, label: string) =>
    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, label } : p)));

  const removePhoto = (id: string) => setPhotos((prev) => prev.filter((p) => p.id !== id));

  const handleSave = () => {
    if (!name.trim()) {
      setError('Give your model a name.');
      return;
    }
    if (photos.length === 0) {
      setError('Add at least one photo (its face + pose).');
      return;
    }
    const model: StudioModel = {
      id: modelId,
      name: name.trim(),
      tag: tag.trim() || undefined,
      photos,
      createdAt: initial?.createdAt ?? Date.now(),
    };
    const res = onSave(model);
    if (!res.ok) setError(res.error ?? 'Could not save the model.');
  };

  if (typeof document === 'undefined') return null;

  // Portal to <body>: the modal must escape the Library's glass-panel, whose
  // backdrop-filter would otherwise contain this position:fixed overlay.
  return createPortal(
    <div
      className="lightbox-overlay"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="glass-panel w-full max-w-lg max-h-[85vh] overflow-y-auto p-6 m-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            {initial ? 'Edit Model' : 'Add Model'}
          </h3>
          <button onClick={onCancel} className="btn-icon" title="Close">
            <X size={16} />
          </button>
        </div>

        {/* Name + tag */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
          <div>
            <label className="text-xs text-[var(--color-text-muted)] block mb-1.5">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aria"
              className="select-styled"
              style={{ backgroundImage: 'none', paddingRight: '16px' }}
            />
          </div>
          <div>
            <label className="text-xs text-[var(--color-text-muted)] block mb-1.5">
              Tag <span className="opacity-60">(optional)</span>
            </label>
            <input
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="e.g. ethnic-wear"
              className="select-styled"
              style={{ backgroundImage: 'none', paddingRight: '16px' }}
            />
          </div>
        </div>

        {/* Photos */}
        <label className="text-xs text-[var(--color-text-muted)] block mb-1.5">
          Pose photos — these define the face &amp; position
        </label>

        {photos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
            {photos.map((photo) => (
              <div key={photo.id} className="relative">
                <div className="relative aspect-[3/4] rounded-lg overflow-hidden border border-[var(--color-border)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.imageDataUri} alt={photo.label} className="w-full h-full object-cover" />
                  <button
                    onClick={() => removePhoto(photo.id)}
                    className="absolute top-1 right-1 w-6 h-6 rounded-md bg-black/60 text-white hover:bg-[var(--color-error)] flex items-center justify-center"
                    title="Remove photo"
                  >
                    <X size={12} />
                  </button>
                </div>
                <input
                  value={photo.label}
                  onChange={(e) => updateLabel(photo.id, e.target.value)}
                  placeholder="Label"
                  className="mt-1.5 w-full text-xs px-2 py-1.5 rounded-md bg-[var(--color-bg-card)] border border-[var(--color-border)] text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent)]"
                />
              </div>
            ))}
          </div>
        )}

        <div
          className="upload-zone p-6 text-center cursor-pointer"
          onClick={() => inputRef.current?.click()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
          }}
          onDragOver={(e) => e.preventDefault()}
          role="button"
          tabIndex={0}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            multiple
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
            className="hidden"
          />
          <div className="relative z-10 flex flex-col items-center gap-2">
            <ImagePlus size={24} className="text-[var(--color-accent)]" />
            <p className="text-sm text-[var(--color-text-primary)]">
              {isProcessing ? 'Processing…' : 'Add pose photos'}
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Drag &amp; drop or click · multiple allowed · auto-resized
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-4 px-3 py-2.5 rounded-lg bg-[var(--color-error)]/10 border border-[var(--color-error)]/20 text-[var(--color-error)] text-xs">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3 mt-6">
          <button onClick={onCancel} className="btn-secondary text-sm">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isProcessing}
            className="btn-primary text-sm flex items-center gap-2 disabled:opacity-50"
            style={{ padding: '10px 24px' }}
          >
            <Check size={15} />
            {initial ? 'Save Changes' : 'Add Model'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
