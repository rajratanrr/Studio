'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Sparkles, Camera, Zap, Upload, Wand2, Info } from 'lucide-react';
import GarmentUploader from './components/GarmentUploader';
import PoseSelector from './components/PoseSelector';
import ModelPresetPicker from './components/ModelPresetPicker';
import ModelLibrary from './components/ModelLibrary';
import ModelPhotoPicker from './components/ModelPhotoPicker';
import JobStatus from './components/JobStatus';
import ResultsGallery from './components/ResultsGallery';
import { POSE_PRESETS } from '@/lib/pose-presets';
import { Job } from '@/lib/job-store';
import {
  StudioModel,
  SaveResult,
  loadModels,
  saveModels,
  upsertModel,
  removeModel,
} from '@/lib/model-store';

type GarmentTab = 'upload' | 'generate';

export default function Dashboard() {
  // ─── Garment Upload State ───
  const [garmentFile, setGarmentFile] = useState<File | null>(null);
  const [garmentPreview, setGarmentPreview] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);

  // ─── Garment source tab + generate prompt ───
  const [garmentTab, setGarmentTab] = useState<GarmentTab>('upload');
  const [variationPrompt, setVariationPrompt] = useState('');

  // ─── Model Library State ───
  const [models, setModels] = useState<StudioModel[]>([]);
  const [activeModelId, setActiveModelId] = useState<string | null>(null);
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);

  // ─── Generate-mode Selection State ───
  const [selectedPoses, setSelectedPoses] = useState<string[]>(POSE_PRESETS.map((p) => p.id));
  const [skinToneId, setSkinToneId] = useState('wheatish');
  const [bodyTypeId, setBodyTypeId] = useState('average');
  const [ageRangeId, setAgeRangeId] = useState('mid');

  // ─── Job State ───
  const [currentJob, setCurrentJob] = useState<Job | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // ─── Load saved models on mount ───
  useEffect(() => {
    setModels(loadModels());
  }, []);

  // ─── Derived State ───
  const activeModel = activeModelId ? models.find((m) => m.id === activeModelId) ?? null : null;
  const isModelMode = !!activeModel && garmentTab === 'upload';
  const unitCount = isModelMode ? selectedPhotoIds.length : selectedPoses.length;
  const hasGenerateSource = !!uploadedUrl || variationPrompt.trim().length > 0;
  const isProcessing =
    currentJob?.poses.some((p) => p.status === 'processing' || p.status === 'queued') ?? false;

  const canSubmit =
    !isSubmitting &&
    !isProcessing &&
    (isModelMode
      ? !!uploadedUrl && selectedPhotoIds.length > 0
      : selectedPoses.length > 0 && hasGenerateSource);

  // ─── Model Library handlers ───
  const persistModels = (next: StudioModel[]): SaveResult => {
    const res = saveModels(next);
    if (res.ok) {
      setModels(next);
      setSaveNotice(null);
    } else {
      setSaveNotice(res.error ?? 'Could not save models.');
    }
    return res;
  };

  const handleSaveModel = (model: StudioModel): SaveResult => {
    const res = persistModels(upsertModel(models, model));
    if (res.ok) {
      // Auto-select the saved model and pre-select all its photos.
      setActiveModelId(model.id);
      setSelectedPhotoIds(model.photos.map((p) => p.id));
      setGarmentTab('upload');
    }
    return res;
  };

  const handleDeleteModel = (id: string) => {
    persistModels(removeModel(models, id));
    if (activeModelId === id) {
      setActiveModelId(null);
      setSelectedPhotoIds([]);
    }
  };

  const handleSelectModel = (id: string | null) => {
    setActiveModelId(id);
    const model = id ? models.find((m) => m.id === id) ?? null : null;
    setSelectedPhotoIds(model ? model.photos.map((p) => p.id) : []);
  };

  // ─── Garment Upload Handler ───
  const handleFileSelected = useCallback(async (file: File, previewUrl: string) => {
    setGarmentFile(file);
    setGarmentPreview(previewUrl);
    setSubmitError(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('garment', file);

      const response = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || 'Upload failed');

      setUploadedUrl(data.previewUrl);
      setUploadedFileName(data.fileName);
    } catch (error) {
      console.error('Upload error:', error);
      setSubmitError(error instanceof Error ? error.message : 'Upload failed');
      setGarmentFile(null);
      setGarmentPreview(null);
    } finally {
      setIsUploading(false);
    }
  }, []);

  const handleClearUpload = useCallback(() => {
    setGarmentFile(null);
    setGarmentPreview(null);
    setUploadedUrl(null);
    setUploadedFileName('');
    setCurrentJob(null);
    setSubmitError(null);
    if (pollingRef.current) clearInterval(pollingRef.current);
  }, []);

  // ─── Status Polling ───
  const startPolling = useCallback((jobId: string) => {
    if (pollingRef.current) clearInterval(pollingRef.current);

    const poll = async () => {
      try {
        const response = await fetch(`/api/status/${jobId}`);
        const data = await response.json();

        if (response.ok && data.job) {
          setCurrentJob(data.job);
          if (['done', 'failed', 'partial'].includes(data.summary.overallStatus)) {
            if (pollingRef.current) clearInterval(pollingRef.current);
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    };

    poll();
    pollingRef.current = setInterval(poll, 2000);
  }, []);

  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  // ─── Submit Handler ───
  const handleSubmit = async () => {
    if (!canSubmit) return;

    setIsSubmitting(true);
    setSubmitError(null);
    setCurrentJob(null);

    try {
      let payload: Record<string, unknown>;

      if (isModelMode && activeModel) {
        const shots = activeModel.photos
          .filter((p) => selectedPhotoIds.includes(p.id))
          .map((p) => ({ id: p.id, label: p.label, imageDataUri: p.imageDataUri }));
        payload = {
          mode: 'model',
          garmentPreviewUrl: uploadedUrl,
          garmentFileName: uploadedFileName,
          modelName: activeModel.name,
          shots,
        };
      } else {
        payload = {
          mode: 'generate',
          garmentPreviewUrl: uploadedUrl,
          garmentFileName: uploadedFileName || 'look.png',
          selectedPoses,
          skinToneId,
          bodyTypeId,
          ageRangeId,
          variationPrompt: variationPrompt.trim() || undefined,
        };
      }

      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to start generation');

      startPolling(data.jobId);
    } catch (error) {
      console.error('Submit error:', error);
      setSubmitError(error instanceof Error ? error.message : 'Submission failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const estCost = (unitCount * 0.075).toFixed(2);
  const estTime = Math.ceil(unitCount * 0.4);

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)]">
      {/* ─── Header ─── */}
      <header className="border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)]/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[var(--color-accent)] to-[#c49843] flex items-center justify-center">
              <Camera size={18} className="text-[var(--color-text-inverse)]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[var(--color-text-primary)] tracking-tight">
                Dusky Studio
              </h1>
              <p className="text-[10px] text-[var(--color-text-muted)] tracking-widest uppercase">
                Virtual Try-On
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--color-text-muted)]">Powered by RR</span>
            <Zap size={12} className="text-[var(--color-accent)]" />
          </div>
        </div>
      </header>

      {/* ─── Main Content ─── */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Page Title */}
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-[var(--color-text-primary)] mb-1">
            Studio Workspace
          </h2>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Build your model library once, then dress any garment on the same face &amp; poses — or
            generate a fresh look in a new colour or dress.
          </p>
        </div>

        {/* ─── Model Library ─── */}
        <section className="mb-8">
          <ModelLibrary
            models={models}
            activeModelId={activeModelId}
            onSelect={handleSelectModel}
            onSave={handleSaveModel}
            onDelete={handleDeleteModel}
            disabled={isProcessing}
          />
          {saveNotice && (
            <div className="mt-3 px-3 py-2.5 rounded-lg bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/20 text-[var(--color-warning)] text-xs">
              {saveNotice}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* ─── Left Column: Controls ─── */}
          <div className="lg:col-span-2 space-y-6">
            {/* Step 1: Garment source */}
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-6 h-6 rounded-full bg-[var(--color-accent)] text-[var(--color-text-inverse)] text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">Garment</h3>
                {isUploading && (
                  <span className="text-xs text-[var(--color-accent)] status-processing">Uploading...</span>
                )}
              </div>

              {/* Tabs */}
              <div className="flex gap-2 mb-3">
                <button
                  onClick={() => setGarmentTab('upload')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    garmentTab === 'upload'
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent-muted)] text-[var(--color-accent)]'
                      : 'border-[var(--color-border)] bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]'
                  }`}
                >
                  <Upload size={13} />
                  Upload photo
                </button>
                <button
                  onClick={() => setGarmentTab('generate')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    garmentTab === 'generate'
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent-muted)] text-[var(--color-accent)]'
                      : 'border-[var(--color-border)] bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]'
                  }`}
                >
                  <Wand2 size={13} />
                  Generate variation
                </button>
              </div>

              {garmentTab === 'upload' ? (
                <GarmentUploader
                  onFileSelected={handleFileSelected}
                  currentPreview={garmentPreview}
                  onClear={handleClearUpload}
                />
              ) : (
                <div className="glass-panel p-5">
                  <label className="text-sm font-medium text-[var(--color-text-primary)] block mb-2">
                    Describe the colour or dress
                  </label>
                  <textarea
                    value={variationPrompt}
                    onChange={(e) => setVariationPrompt(e.target.value)}
                    placeholder="e.g. emerald-green silk saree with gold border"
                    rows={3}
                    className="w-full px-4 py-3 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border)] text-[var(--color-text-primary)] text-sm resize-none focus:outline-none focus:border-[var(--color-accent)] focus:shadow-[0_0_0_3px_var(--color-accent-muted)]"
                  />
                  <p className="text-xs text-[var(--color-text-muted)] mt-2 flex items-start gap-1.5">
                    <Info size={13} className="mt-0.5 flex-shrink-0" />
                    <span>
                      {uploadedUrl
                        ? 'Your uploaded garment will be restyled with this description.'
                        : 'With no uploaded garment, the look is generated purely from this description.'}
                      {activeModel &&
                        ' Note: variations generate a fresh face — your saved model’s exact face is preserved only in the Upload tab.'}
                    </span>
                  </p>
                </div>
              )}
            </section>

            {/* Step 2: Shots (model mode) or Poses + Attributes (generate mode) */}
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-6 h-6 rounded-full bg-[var(--color-accent)] text-[var(--color-text-inverse)] text-xs font-bold flex items-center justify-center">
                  2
                </span>
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {isModelMode ? `Choose ${activeModel?.name}’s shots` : 'Poses & Model Look'}
                </h3>
              </div>

              {isModelMode && activeModel ? (
                <div className="glass-panel p-5">
                  <ModelPhotoPicker
                    photos={activeModel.photos}
                    selectedIds={selectedPhotoIds}
                    onChange={setSelectedPhotoIds}
                    disabled={isProcessing}
                  />
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="glass-panel p-5">
                    <PoseSelector
                      selectedPoses={selectedPoses}
                      onChange={setSelectedPoses}
                      disabled={isProcessing}
                    />
                  </div>
                  <div className="glass-panel p-5">
                    <ModelPresetPicker
                      skinToneId={skinToneId}
                      bodyTypeId={bodyTypeId}
                      ageRangeId={ageRangeId}
                      onSkinToneChange={setSkinToneId}
                      onBodyTypeChange={setBodyTypeId}
                      onAgeRangeChange={setAgeRangeId}
                      disabled={isProcessing}
                    />
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* ─── Right Column: Submit & Status ─── */}
          <div className="space-y-6">
            <div className="glass-panel p-5 sticky top-24">
              <h3 className="text-sm font-semibold text-[var(--color-text-primary)] mb-4">
                Generation Summary
              </h3>

              <div className="space-y-3 mb-5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">Mode</span>
                  <span className="text-[var(--color-text-primary)] font-medium">
                    {isModelMode ? 'Dress saved model' : 'Generate look'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">Model</span>
                  <span className="text-[var(--color-text-primary)] font-medium">
                    {activeModel ? activeModel.name : '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">
                    {isModelMode ? 'Garment' : 'Source'}
                  </span>
                  <span
                    className={`font-medium ${
                      isModelMode
                        ? uploadedUrl
                          ? 'text-[var(--color-success)]'
                          : 'text-[var(--color-text-muted)]'
                        : hasGenerateSource
                        ? 'text-[var(--color-success)]'
                        : 'text-[var(--color-text-muted)]'
                    }`}
                  >
                    {isModelMode
                      ? uploadedUrl
                        ? '✓ Uploaded'
                        : 'Not uploaded'
                      : uploadedUrl
                      ? '✓ Garment'
                      : variationPrompt.trim()
                      ? '✓ Described'
                      : 'None'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">
                    {isModelMode ? 'Shots' : 'Poses'}
                  </span>
                  <span className="text-[var(--color-text-primary)] font-medium">
                    {unitCount} selected
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">Est. Cost</span>
                  <span className="text-[var(--color-accent)] font-medium">${estCost}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">Est. Time</span>
                  <span className="text-[var(--color-text-primary)] font-medium">~{estTime} min</span>
                </div>
              </div>

              <div className="border-t border-[var(--color-border)] pt-4">
                <button
                  onClick={handleSubmit}
                  disabled={!canSubmit}
                  className="btn-primary w-full flex items-center justify-center gap-2"
                >
                  <Sparkles size={16} />
                  {isSubmitting
                    ? 'Starting...'
                    : isProcessing
                    ? 'Processing...'
                    : isModelMode
                    ? 'Generate Try-On'
                    : 'Generate Look'}
                </button>

                {/* Contextual hints */}
                {isModelMode && !uploadedUrl && (
                  <p className="text-xs text-[var(--color-text-muted)] text-center mt-3">
                    Upload a garment photo to dress {activeModel?.name}
                  </p>
                )}
                {isModelMode && uploadedUrl && selectedPhotoIds.length === 0 && (
                  <p className="text-xs text-[var(--color-warning)] text-center mt-3">
                    Select at least one of the model’s photos
                  </p>
                )}
                {!isModelMode && !hasGenerateSource && (
                  <p className="text-xs text-[var(--color-text-muted)] text-center mt-3">
                    Upload a garment or describe a colour/dress to get started
                  </p>
                )}
                {!isModelMode && hasGenerateSource && selectedPoses.length === 0 && (
                  <p className="text-xs text-[var(--color-warning)] text-center mt-3">
                    Select at least one pose
                  </p>
                )}
              </div>

              {submitError && (
                <div className="mt-4 px-3 py-2.5 rounded-lg bg-[var(--color-error)]/10 border border-[var(--color-error)]/20 text-[var(--color-error)] text-xs animate-fade-in-up">
                  {submitError}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ─── Job Status ─── */}
        {currentJob && (
          <div className="mt-8">
            <JobStatus job={currentJob} />
          </div>
        )}

        {/* ─── Results Gallery ─── */}
        {currentJob && (
          <div className="mt-8">
            <ResultsGallery job={currentJob} />
          </div>
        )}
      </main>

      {/* ─── Footer ─── */}
      <footer className="border-t border-[var(--color-border)] mt-16">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between text-xs text-[var(--color-text-muted)]">
          <span>Dusky Studio · Internal Tool</span>
          <span>Fabric fidelity is non-negotiable ✦</span>
        </div>
      </footer>
    </div>
  );
}
