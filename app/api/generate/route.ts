import { NextRequest, NextResponse } from 'next/server';
import { createJob, updatePoseStatus } from '@/lib/job-store';
import { submitProductToModel, submitTryOnMax, waitForCompletion } from '@/lib/fashn-client';
import { buildModelPrompt } from '@/lib/model-presets';
import { getPoseById } from '@/lib/pose-presets';

/** A single unit of work in model mode: one of the saved model's photos. */
interface Shot {
  id: string;
  label: string;
  imageDataUri: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const mode: 'model' | 'generate' = body.mode === 'model' ? 'model' : 'generate';

    const { garmentPreviewUrl, garmentFileName } = body;

    // Resolve the garment to an absolute URL / data URI Fashn can fetch.
    // (Uploads are data URIs, so this is usually a passthrough.)
    let garmentUrl: string | undefined = garmentPreviewUrl || undefined;
    if (
      garmentUrl &&
      !garmentUrl.startsWith('data:') &&
      !garmentUrl.startsWith('http')
    ) {
      const origin = request.headers.get('origin') || request.headers.get('host') || 'http://localhost:3000';
      const protocol = origin.startsWith('http') ? '' : 'http://';
      garmentUrl = `${protocol}${origin}${garmentUrl}`;
    }

    // ─── Model mode: dress a saved model's photos via try-on ───
    if (mode === 'model') {
      const shots: Shot[] = Array.isArray(body.shots) ? body.shots : [];
      const validShots = shots.filter(
        (s) => s && typeof s.id === 'string' && typeof s.imageDataUri === 'string'
      );

      if (!garmentUrl) {
        return NextResponse.json(
          { error: 'Upload a garment photo to dress your model.' },
          { status: 400 }
        );
      }
      if (validShots.length === 0) {
        return NextResponse.json(
          { error: 'Select at least one of the model’s photos to generate.' },
          { status: 400 }
        );
      }

      const job = createJob({
        garmentFileName: garmentFileName || 'garment.png',
        garmentPreviewUrl: garmentUrl,
        mode: 'model',
        modelName: typeof body.modelName === 'string' ? body.modelName : undefined,
        poseIds: validShots.map((s) => ({ id: s.id, label: s.label || 'Shot' })),
      });

      processTryOnInBackground(job.id, garmentUrl, validShots);

      return NextResponse.json({ success: true, jobId: job.id, totalPoses: validShots.length });
    }

    // ─── Generate mode: product-to-model from attributes + optional variation ───
    const { selectedPoses, skinToneId, bodyTypeId, ageRangeId, variationPrompt } = body;

    const poseInfos = (Array.isArray(selectedPoses) ? selectedPoses : [])
      .map((id: string) => {
        const preset = getPoseById(id);
        return preset ? { id: preset.id, label: preset.label } : null;
      })
      .filter(Boolean) as { id: string; label: string }[];

    if (poseInfos.length === 0) {
      return NextResponse.json({ error: 'No valid poses selected.' }, { status: 400 });
    }
    if (!garmentUrl && !(typeof variationPrompt === 'string' && variationPrompt.trim())) {
      return NextResponse.json(
        { error: 'Upload a garment photo or describe a colour/dress to generate.' },
        { status: 400 }
      );
    }

    let modelPrompt = buildModelPrompt(
      skinToneId || 'wheatish',
      bodyTypeId || 'average',
      ageRangeId || 'mid'
    );
    if (typeof variationPrompt === 'string' && variationPrompt.trim()) {
      modelPrompt = `${modelPrompt}, wearing ${variationPrompt.trim()}`;
    }

    const job = createJob({
      garmentFileName: garmentFileName || 'garment.png',
      garmentPreviewUrl: garmentUrl || '',
      skinToneId: skinToneId || 'wheatish',
      bodyTypeId: bodyTypeId || 'average',
      ageRangeId: ageRangeId || 'mid',
      mode: 'generate',
      poseIds: poseInfos,
    });

    processGenerateInBackground(job.id, garmentUrl, modelPrompt, poseInfos);

    return NextResponse.json({ success: true, jobId: job.id, totalPoses: poseInfos.length });
  } catch (error) {
    console.error('Generate error:', error);
    return NextResponse.json(
      { error: 'Failed to start generation. Please try again.' },
      { status: 500 }
    );
  }
}

/**
 * Model mode — for each selected model photo, put the garment on that exact
 * face + pose via Fashn `tryon-max`. Runs sequentially in the background.
 */
async function processTryOnInBackground(jobId: string, garmentUrl: string, shots: Shot[]) {
  for (const shot of shots) {
    try {
      updatePoseStatus(jobId, shot.id, { status: 'processing', startedAt: Date.now() });

      const submission = await submitTryOnMax({
        productImageUrl: garmentUrl,
        modelImageUrl: shot.imageDataUri,
        outputFormat: 'png',
      });

      if (submission.error) throw new Error(submission.error);

      updatePoseStatus(jobId, shot.id, { predictionId: submission.id });

      const result = await waitForCompletion(submission.id);

      if (result.status === 'completed' && result.output && result.output.length > 0) {
        updatePoseStatus(jobId, shot.id, {
          status: 'done',
          imageUrl: result.output[0],
          completedAt: Date.now(),
        });
      } else {
        throw new Error(result.error || 'Generation completed but no output received');
      }
    } catch (error) {
      console.error(`Failed try-on for shot ${shot.id}:`, error);
      updatePoseStatus(jobId, shot.id, {
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error',
        completedAt: Date.now(),
      });
    }
  }
}

/**
 * Generate mode — product-to-model per pose. Face is freshly synthesized.
 */
async function processGenerateInBackground(
  jobId: string,
  garmentUrl: string | undefined,
  modelPrompt: string,
  poses: { id: string; label: string }[]
) {
  for (const pose of poses) {
    try {
      const posePreset = getPoseById(pose.id);
      if (!posePreset) continue;

      updatePoseStatus(jobId, pose.id, { status: 'processing', startedAt: Date.now() });

      const fullPrompt = `${modelPrompt}, ${posePreset.promptFragment}`;

      const submission = await submitProductToModel({
        productImageUrl: garmentUrl,
        prompt: fullPrompt,
        outputFormat: 'png',
      });

      if (submission.error) throw new Error(submission.error);

      updatePoseStatus(jobId, pose.id, { predictionId: submission.id });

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
