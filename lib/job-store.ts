import { v4 as uuidv4 } from 'uuid';

// ─── Types ───

export type PoseStatus = 'queued' | 'processing' | 'done' | 'failed';

export interface PoseResult {
  poseId: string;
  poseLabel: string;
  status: PoseStatus;
  imageUrl?: string;
  /** The Fashn prediction ID for status polling */
  predictionId?: string;
  error?: string;
  startedAt?: number;
  completedAt?: number;
}

export interface Job {
  id: string;
  garmentFileName: string;
  garmentPreviewUrl: string;
  skinToneId: string;
  bodyTypeId: string;
  ageRangeId: string;
  /** 'model' = dress a saved model's photos (try-on); 'generate' = product-to-model */
  mode: 'model' | 'generate';
  /** Name of the saved model used (model mode), for display */
  modelName?: string;
  poses: PoseResult[];
  createdAt: number;
  updatedAt: number;
}

// ─── In-Memory Store (MVP — replaced by DB in Phase 2) ───

const jobs = new Map<string, Job>();

// Clean up jobs older than 24 hours every 30 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const [id, job] of jobs) {
      if (job.createdAt < cutoff) {
        jobs.delete(id);
      }
    }
  }, 30 * 60 * 1000);
}

// ─── CRUD Operations ───

export function createJob(params: {
  garmentFileName: string;
  garmentPreviewUrl: string;
  skinToneId?: string;
  bodyTypeId?: string;
  ageRangeId?: string;
  mode?: 'model' | 'generate';
  modelName?: string;
  poseIds: { id: string; label: string }[];
}): Job {
  const id = uuidv4();
  const now = Date.now();

  const job: Job = {
    id,
    garmentFileName: params.garmentFileName,
    garmentPreviewUrl: params.garmentPreviewUrl,
    skinToneId: params.skinToneId ?? '',
    bodyTypeId: params.bodyTypeId ?? '',
    ageRangeId: params.ageRangeId ?? '',
    mode: params.mode ?? 'generate',
    modelName: params.modelName,
    poses: params.poseIds.map(p => ({
      poseId: p.id,
      poseLabel: p.label,
      status: 'queued' as PoseStatus,
    })),
    createdAt: now,
    updatedAt: now,
  };

  jobs.set(id, job);
  return job;
}

export function getJob(id: string): Job | undefined {
  return jobs.get(id);
}

export function updatePoseStatus(
  jobId: string,
  poseId: string,
  update: Partial<PoseResult>
): Job | undefined {
  const job = jobs.get(jobId);
  if (!job) return undefined;

  const pose = job.poses.find(p => p.poseId === poseId);
  if (!pose) return undefined;

  Object.assign(pose, update);
  job.updatedAt = Date.now();
  return job;
}

export function getJobSummary(job: Job) {
  const total = job.poses.length;
  const done = job.poses.filter(p => p.status === 'done').length;
  const failed = job.poses.filter(p => p.status === 'failed').length;
  const processing = job.poses.filter(p => p.status === 'processing').length;
  const queued = job.poses.filter(p => p.status === 'queued').length;

  let overallStatus: 'queued' | 'processing' | 'done' | 'partial' | 'failed';
  if (done === total) overallStatus = 'done';
  else if (failed === total) overallStatus = 'failed';
  else if (done + failed === total) overallStatus = 'partial';
  else if (processing > 0 || done > 0) overallStatus = 'processing';
  else overallStatus = 'queued';

  return { total, done, failed, processing, queued, overallStatus };
}

export function listRecentJobs(limit: number = 10): Job[] {
  return Array.from(jobs.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}
