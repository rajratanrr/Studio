import { NextRequest, NextResponse } from 'next/server';
import { createJob, updatePoseStatus } from '@/lib/job-store';
import { submitProductToModel, waitForCompletion } from '@/lib/fashn-client';
import { buildModelPrompt } from '@/lib/model-presets';
import { getPoseById } from '@/lib/pose-presets';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      garmentPreviewUrl,
      garmentFileName,
      selectedPoses,
      skinToneId,
      bodyTypeId,
      ageRangeId,
    } = body;

    // Validate required fields
    if (!garmentPreviewUrl || !selectedPoses?.length) {
      return NextResponse.json(
        { error: 'Missing required fields: garment image and at least one pose.' },
        { status: 400 }
      );
    }

    // Build pose info array
    const poseInfos = selectedPoses
      .map((id: string) => {
        const preset = getPoseById(id);
        return preset ? { id: preset.id, label: preset.label } : null;
      })
      .filter(Boolean) as { id: string; label: string }[];

    if (poseInfos.length === 0) {
      return NextResponse.json(
        { error: 'No valid poses selected.' },
        { status: 400 }
      );
    }

    // Create the job
    const job = createJob({
      garmentFileName: garmentFileName || 'garment.png',
      garmentPreviewUrl,
      skinToneId: skinToneId || 'wheatish',
      bodyTypeId: bodyTypeId || 'average',
      ageRangeId: ageRangeId || 'mid',
      poseIds: poseInfos,
    });

    // Build the base model description prompt
    const modelPrompt = buildModelPrompt(
      skinToneId || 'wheatish',
      bodyTypeId || 'average',
      ageRangeId || 'mid'
    );

    // Construct the full garment URL for the API
    // In development, we need the full URL (not just the path)
    const origin = request.headers.get('origin') || request.headers.get('host') || 'http://localhost:3000';
    const protocol = origin.startsWith('http') ? '' : 'http://';
    const fullGarmentUrl = `${protocol}${origin}${garmentPreviewUrl}`;

    // Process poses sequentially (as per requirements) in the background
    // Don't await this — return the job ID immediately so the frontend can poll
    processJobInBackground(job.id, fullGarmentUrl, modelPrompt, poseInfos);

    return NextResponse.json({
      success: true,
      jobId: job.id,
      totalPoses: poseInfos.length,
    });
  } catch (error) {
    console.error('Generate error:', error);
    return NextResponse.json(
      { error: 'Failed to start generation. Please try again.' },
      { status: 500 }
    );
  }
}

/**
 * Process each pose sequentially in the background.
 * Updates job status as each pose completes or fails.
 */
async function processJobInBackground(
  jobId: string,
  garmentUrl: string,
  modelPrompt: string,
  poses: { id: string; label: string }[]
) {
  for (const pose of poses) {
    try {
      const posePreset = getPoseById(pose.id);
      if (!posePreset) continue;

      // Mark as processing
      updatePoseStatus(jobId, pose.id, {
        status: 'processing',
        startedAt: Date.now(),
      });

      // Build the full prompt for this specific pose
      const fullPrompt = `${modelPrompt}, ${posePreset.promptFragment}`;

      // Submit to Fashn API
      const submission = await submitProductToModel({
        productImageUrl: garmentUrl,
        prompt: fullPrompt,
        outputFormat: 'png',
      });

      if (submission.error) {
        throw new Error(submission.error);
      }

      // Store prediction ID and wait for completion
      updatePoseStatus(jobId, pose.id, {
        predictionId: submission.id,
      });

      const result = await waitForCompletion(submission.id);

      if (result.status === 'completed' && result.output && result.output.length > 0) {
        updatePoseStatus(jobId, pose.id, {
          status: 'done',
          imageUrl: result.output[0],
          completedAt: Date.now(),
        });
      } else {
        throw new Error(result.error || 'Generation completed but no output received');
      }
    } catch (error) {
      console.error(`Failed to generate pose ${pose.id}:`, error);
      updatePoseStatus(jobId, pose.id, {
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error',
        completedAt: Date.now(),
      });
    }
  }
}
