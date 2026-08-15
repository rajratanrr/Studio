'use client';

import { Job, getJobSummary, PoseStatus } from '@/lib/job-store';
import { Loader2, CheckCircle2, XCircle, Clock } from 'lucide-react';

interface JobStatusProps {
  job: Job | null;
}

const STATUS_CONFIG: Record<PoseStatus, { icon: React.ReactNode; color: string; label: string }> = {
  queued: {
    icon: <Clock size={14} />,
    color: 'var(--color-text-muted)',
    label: 'Waiting',
  },
  processing: {
    icon: <Loader2 size={14} className="animate-spin" />,
    color: 'var(--color-accent)',
    label: 'Generating...',
  },
  done: {
    icon: <CheckCircle2 size={14} />,
    color: 'var(--color-success)',
    label: 'Done',
  },
  failed: {
    icon: <XCircle size={14} />,
    color: 'var(--color-error)',
    label: 'Failed',
  },
};

export default function JobStatus({ job }: JobStatusProps) {
  if (!job) return null;

  const summary = getJobSummary(job);
  const progressPercent = summary.total > 0 ? ((summary.done + summary.failed) / summary.total) * 100 : 0;

  const overallLabel = {
    queued: 'Batch queued — waiting to start...',
    processing: `Generating poses (${summary.done} of ${summary.total} complete)...`,
    done: `All ${summary.total} poses generated successfully!`,
    partial: `${summary.done} of ${summary.total} poses completed (${summary.failed} failed)`,
    failed: 'Generation failed. Please try again.',
  }[summary.overallStatus];

  const overallColor = {
    queued: 'var(--color-text-muted)',
    processing: 'var(--color-accent)',
    done: 'var(--color-success)',
    partial: 'var(--color-warning)',
    failed: 'var(--color-error)',
  }[summary.overallStatus];

  return (
    <div className="glass-panel p-5 animate-fade-in-up">
      {/* Overall status */}
      <div className="flex items-center gap-3 mb-4">
        <div
          className={`w-2.5 h-2.5 rounded-full ${summary.overallStatus === 'processing' ? 'status-processing' : ''}`}
          style={{ backgroundColor: overallColor }}
        />
        <p className="text-sm font-medium" style={{ color: overallColor }}>
          {overallLabel}
        </p>
      </div>

      {/* Progress bar */}
      <div className="progress-bar mb-4">
        <div
          className="progress-bar-fill"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Per-pose status */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {job.poses.map((pose) => {
          const config = STATUS_CONFIG[pose.status];
          return (
            <div
              key={pose.poseId}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)]"
            >
              <span style={{ color: config.color }}>{config.icon}</span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--color-text-primary)] truncate">
                  {pose.poseLabel}
                </p>
                <p className="text-[10px]" style={{ color: config.color }}>
                  {config.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Estimated time */}
      {summary.overallStatus === 'processing' && (
        <p className="mt-3 text-xs text-[var(--color-text-muted)]">
          Estimated ~{Math.ceil((summary.queued + summary.processing) * 25)} seconds remaining
        </p>
      )}
    </div>
  );
}
