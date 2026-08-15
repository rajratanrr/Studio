'use client';

import { useState } from 'react';
import { Download, ZoomIn, X, RotateCcw, XCircle } from 'lucide-react';
import { Job, PoseResult, getJobSummary } from '@/lib/job-store';

interface ResultsGalleryProps {
  job: Job | null;
  onRetryPose?: (poseId: string) => void;
}

export default function ResultsGallery({ job, onRetryPose }: ResultsGalleryProps) {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxLabel, setLightboxLabel] = useState('');

  if (!job) return null;

  const summary = getJobSummary(job);
  const completedPoses = job.poses.filter(p => p.status === 'done' && p.imageUrl);
  const failedPoses = job.poses.filter(p => p.status === 'failed');

  if (completedPoses.length === 0 && failedPoses.length === 0) return null;

  const handleDownload = async (url: string, filename: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  const handleDownloadAll = async () => {
    // Download each image individually (ZIP would require server-side route)
    for (const pose of completedPoses) {
      if (pose.imageUrl) {
        await handleDownload(
          pose.imageUrl,
          `${job.garmentFileName.replace(/\.[^/.]+$/, '')}_${pose.poseId}.png`
        );
        // Small delay to avoid browser blocking multiple downloads
        await new Promise(r => setTimeout(r, 500));
      }
    }
  };

  return (
    <div className="animate-fade-in-up">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Results
          </h3>
          <p className="text-xs text-[var(--color-text-muted)]">
            {completedPoses.length} of {job.poses.length} poses generated
          </p>
        </div>
        {completedPoses.length > 1 && (
          <button onClick={handleDownloadAll} className="btn-secondary text-xs flex items-center gap-1.5">
            <Download size={14} />
            Download All ({completedPoses.length})
          </button>
        )}
      </div>

      {/* Gallery Grid */}
      <div className="gallery-grid">
        {/* Original garment for reference */}
        <div className="gallery-item relative group">
          <img
            src={job.garmentPreviewUrl}
            alt="Original garment"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent">
            <p className="text-xs font-medium text-white/90">Original Garment</p>
            <p className="text-[10px] text-white/60">Reference photo</p>
          </div>
          <div className="absolute top-2 left-2 px-2 py-1 rounded-md bg-black/60 text-[10px] text-white/80 font-medium">
            SOURCE
          </div>
        </div>

        {/* Generated poses */}
        {completedPoses.map((pose: PoseResult) => (
          <div key={pose.poseId} className="gallery-item relative group">
            <img
              src={pose.imageUrl}
              alt={`${pose.poseLabel} try-on result`}
              className="w-full h-full object-cover"
            />

            {/* Label overlay */}
            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent">
              <p className="text-xs font-medium text-white/90">{pose.poseLabel}</p>
              {pose.completedAt && pose.startedAt && (
                <p className="text-[10px] text-white/60">
                  Generated in {Math.round((pose.completedAt - pose.startedAt) / 1000)}s
                </p>
              )}
            </div>

            {/* Hover controls */}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => {
                  setLightboxUrl(pose.imageUrl || null);
                  setLightboxLabel(pose.poseLabel);
                }}
                className="btn-icon bg-black/60 border-white/20 text-white hover:bg-black/80"
                title="View full size"
              >
                <ZoomIn size={16} />
              </button>
              <button
                onClick={() => pose.imageUrl && handleDownload(
                  pose.imageUrl,
                  `${job.garmentFileName.replace(/\.[^/.]+$/, '')}_${pose.poseId}.png`
                )}
                className="btn-icon bg-black/60 border-white/20 text-white hover:bg-black/80"
                title="Download"
              >
                <Download size={16} />
              </button>
            </div>

            {/* Done badge */}
            <div className="absolute top-2 left-2 px-2 py-1 rounded-md bg-[var(--color-success)]/20 border border-[var(--color-success)]/30 text-[10px] text-[var(--color-success)] font-medium">
              ✓ DONE
            </div>
          </div>
        ))}

        {/* Failed poses */}
        {failedPoses.map((pose: PoseResult) => (
          <div key={pose.poseId} className="gallery-item relative flex items-center justify-center bg-[var(--color-bg-secondary)]">
            <div className="text-center p-4">
              <XCircle className="mx-auto mb-2 text-[var(--color-error)]" size={24} />
              <p className="text-xs font-medium text-[var(--color-text-primary)] mb-1">
                {pose.poseLabel}
              </p>
              <p className="text-[10px] text-[var(--color-error)] mb-3">
                {pose.error || 'Generation failed'}
              </p>
              {onRetryPose && (
                <button
                  onClick={() => onRetryPose(pose.poseId)}
                  className="btn-secondary text-xs flex items-center gap-1.5 mx-auto"
                >
                  <RotateCcw size={12} />
                  Retry
                </button>
              )}
            </div>
          </div>
        ))}

        {/* Shimmer loading placeholders */}
        {job.poses
          .filter(p => p.status === 'queued' || p.status === 'processing')
          .map((pose: PoseResult) => (
            <div key={pose.poseId} className="gallery-item flex items-center justify-center bg-[var(--color-bg-secondary)]">
              <div className="text-center">
                <div className="shimmer w-32 h-32 rounded-lg mx-auto mb-3" />
                <p className="text-xs text-[var(--color-text-muted)]">{pose.poseLabel}</p>
                <p className="text-[10px] text-[var(--color-accent)] status-processing mt-1">
                  {pose.status === 'processing' ? 'Generating...' : 'Queued'}
                </p>
              </div>
            </div>
          ))}
      </div>

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="lightbox-overlay"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute top-6 right-6 btn-icon bg-white/10 border-white/20 text-white hover:bg-white/20"
          >
            <X size={18} />
          </button>
          <div className="text-center" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxUrl} alt={lightboxLabel} />
            <p className="mt-3 text-sm text-white/70">{lightboxLabel}</p>
          </div>
        </div>
      )}
    </div>
  );
}


