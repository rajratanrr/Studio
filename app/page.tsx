'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Sparkles, Camera, Zap } from 'lucide-react';
import GarmentUploader from './components/GarmentUploader';
import PoseSelector from './components/PoseSelector';
import ModelPresetPicker from './components/ModelPresetPicker';
import JobStatus from './components/JobStatus';
import ResultsGallery from './components/ResultsGallery';
import { POSE_PRESETS } from '@/lib/pose-presets';
import { Job } from '@/lib/job-store';

export default function Dashboard() {
  // ─── Upload State ───
  const [garmentFile, setGarmentFile] = useState<File | null>(null);
  const [garmentPreview, setGarmentPreview] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);

  // ─── Selection State ───
  const [selectedPoses, setSelectedPoses] = useState<string[]>(POSE_PRESETS.map(p => p.id));
  const [skinToneId, setSkinToneId] = useState('wheatish');
  const [bodyTypeId, setBodyTypeId] = useState('average');
  const [ageRangeId, setAgeRangeId] = useState('mid');

  // ─── Job State ───
  const [currentJob, setCurrentJob] = useState<Job | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // ─── Derived State ───
  const isProcessing = currentJob?.poses.some(p => p.status === 'processing' || p.status === 'queued') ?? false;
  const canSubmit = !!uploadedUrl && selectedPoses.length > 0 && !isSubmitting && !isProcessing;

  // ─── File Upload Handler ───
  const handleFileSelected = useCallback(async (file: File, previewUrl: string) => {
    setGarmentFile(file);
    setGarmentPreview(previewUrl);
    setSubmitError(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('garment', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Upload failed');
      }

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

          // Stop polling when all poses are complete or failed
          if (data.summary.overallStatus === 'done' || data.summary.overallStatus === 'failed' || data.summary.overallStatus === 'partial') {
            if (pollingRef.current) clearInterval(pollingRef.current);
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    };

    // Poll immediately, then every 2 seconds
    poll();
    pollingRef.current = setInterval(poll, 2000);
  }, []);

  // Clean up polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  // ─── Submit Handler ───
  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    setIsSubmitting(true);
    setSubmitError(null);
    setCurrentJob(null);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          garmentPreviewUrl: uploadedUrl,
          garmentFileName: uploadedFileName,
          selectedPoses,
          skinToneId,
          bodyTypeId,
          ageRangeId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to start generation');
      }

      // Start polling for status
      startPolling(data.jobId);
    } catch (error) {
      console.error('Submit error:', error);
      setSubmitError(error instanceof Error ? error.message : 'Submission failed');
    } finally {
      setIsSubmitting(false);
    }
  }, [canSubmit, uploadedUrl, uploadedFileName, selectedPoses, skinToneId, bodyTypeId, ageRangeId, startPolling]);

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
            <span className="text-xs text-[var(--color-text-muted)]">
              Powered by RR
            </span>
            <Zap size={12} className="text-[var(--color-accent)]" />
          </div>
        </div>
      </header>

      {/* ─── Main Content ─── */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Page Title */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-[var(--color-text-primary)] mb-1">
            Generate Try-On Images
          </h2>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Upload a garment photo → select poses → choose model settings → generate catalog-ready images
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* ─── Left Column: Controls ─── */}
          <div className="lg:col-span-2 space-y-6">
            {/* Step 1: Upload */}
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-6 h-6 rounded-full bg-[var(--color-accent)] text-[var(--color-text-inverse)] text-xs font-bold flex items-center justify-center">1</span>
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">Upload Garment</h3>
                {isUploading && <span className="text-xs text-[var(--color-accent)] status-processing">Uploading...</span>}
              </div>
              <GarmentUploader
                onFileSelected={handleFileSelected}
                currentPreview={garmentPreview}
                onClear={handleClearUpload}
              />
            </section>

            {/* Step 2: Select Poses */}
            <section className={!uploadedUrl ? 'opacity-40 pointer-events-none' : ''}>
              <div className="flex items-center gap-2 mb-3">
                <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${uploadedUrl ? 'bg-[var(--color-accent)] text-[var(--color-text-inverse)]' : 'bg-[var(--color-bg-elevated)] text-[var(--color-text-muted)]'}`}>2</span>
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">Choose Poses</h3>
              </div>
              <PoseSelector
                selectedPoses={selectedPoses}
                onChange={setSelectedPoses}
                disabled={isProcessing}
              />
            </section>

            {/* Step 3: Model Preset */}
            <section className={!uploadedUrl ? 'opacity-40 pointer-events-none' : ''}>
              <div className="flex items-center gap-2 mb-3">
                <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${uploadedUrl ? 'bg-[var(--color-accent)] text-[var(--color-text-inverse)]' : 'bg-[var(--color-bg-elevated)] text-[var(--color-text-muted)]'}`}>3</span>
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">Model Settings</h3>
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
            </section>
          </div>

          {/* ─── Right Column: Submit & Status ─── */}
          <div className="space-y-6">
            {/* Submit Card */}
            <div className="glass-panel p-5 sticky top-24">
              <h3 className="text-sm font-semibold text-[var(--color-text-primary)] mb-4">
                Generation Summary
              </h3>
              
              <div className="space-y-3 mb-5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">Garment</span>
                  <span className={`font-medium ${uploadedUrl ? 'text-[var(--color-success)]' : 'text-[var(--color-text-muted)]'}`}>
                    {uploadedUrl ? '✓ Uploaded' : 'Not uploaded'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">Poses</span>
                  <span className="text-[var(--color-text-primary)] font-medium">
                    {selectedPoses.length} selected
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">Est. Cost</span>
                  <span className="text-[var(--color-accent)] font-medium">
                    ${(selectedPoses.length * 0.075).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">Est. Time</span>
                  <span className="text-[var(--color-text-primary)] font-medium">
                    ~{Math.ceil(selectedPoses.length * 0.4)} min
                  </span>
                </div>
              </div>

              <div className="border-t border-[var(--color-border)] pt-4">
                <button
                  onClick={handleSubmit}
                  disabled={!canSubmit}
                  className="btn-primary w-full flex items-center justify-center gap-2"
                >
                  <Sparkles size={16} />
                  {isSubmitting ? 'Starting...' : isProcessing ? 'Processing...' : 'Generate Try-On Images'}
                </button>

                {!uploadedUrl && (
                  <p className="text-xs text-[var(--color-text-muted)] text-center mt-3">
                    Upload a garment photo to get started
                  </p>
                )}

                {uploadedUrl && selectedPoses.length === 0 && (
                  <p className="text-xs text-[var(--color-warning)] text-center mt-3">
                    Select at least one pose
                  </p>
                )}
              </div>

              {/* Error display */}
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
            <ResultsGallery
              job={currentJob}
              onRetryPose={(poseId) => {
                console.log('Retry pose:', poseId);
                // TODO: Implement individual pose retry
              }}
            />
          </div>
        )}
      </main>

      {/* ─── Footer ─── */}
      <footer className="border-t border-[var(--color-border)] mt-16">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between text-xs text-[var(--color-text-muted)]">
          <span>VTON Studio · Internal Tool</span>
          <span>Fabric fidelity is non-negotiable ✦</span>
        </div>
      </footer>
    </div>
  );
}
