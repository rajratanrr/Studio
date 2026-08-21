import { NextRequest, NextResponse } from 'next/server';
import { getJob, getJobSummary } from '@/lib/job-store';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const job = getJob(jobId);

    if (!job) {
      return NextResponse.json(
        { error: 'Job not found. It may have expired (jobs are kept for 24 hours).' },
        { status: 404 }
      );
    }

    const summary = getJobSummary(job);

    return NextResponse.json({
      job: {
        id: job.id,
        garmentFileName: job.garmentFileName,
        garmentPreviewUrl: job.garmentPreviewUrl,
        skinToneId: job.skinToneId,
        bodyTypeId: job.bodyTypeId,
        ageRangeId: job.ageRangeId,
        mode: job.mode,
        modelName: job.modelName,
        poses: job.poses.map(p => ({
          poseId: p.poseId,
          poseLabel: p.poseLabel,
          status: p.status,
          imageUrl: p.imageUrl,
          error: p.error,
          startedAt: p.startedAt,
          completedAt: p.completedAt,
        })),
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
      },
      summary: {
        total: summary.total,
        done: summary.done,
        failed: summary.failed,
        processing: summary.processing,
        queued: summary.queued,
        overallStatus: summary.overallStatus,
      },
    });
  } catch (error) {
    console.error('Status check error:', error);
    return NextResponse.json(
      { error: 'Failed to check job status.' },
      { status: 500 }
    );
  }
}
