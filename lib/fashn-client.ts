/**
 * Fashn.ai API Client
 * 
 * Wraps the Fashn REST API for our Virtual Try-On workflow.
 * Uses the `product-to-model` endpoint to convert flat-lay garment photos
 * into model photos across different poses.
 * 
 * API Docs: https://docs.fashn.ai
 */

const FASHN_API_BASE = 'https://api.fashn.ai';

function getApiKey(): string {
  const key = process.env.FASHN_API_KEY;
  if (!key) {
    throw new Error(
      'FASHN_API_KEY is not set. Please add it to your .env.local file. ' +
      'Sign up at https://app.fashn.ai to get your API key.'
    );
  }
  return key;
}

// ─── Types ───

export interface FashnRunResponse {
  id: string;
  error: string | null;
}

export interface FashnStatusResponse {
  id: string;
  status: 'starting' | 'processing' | 'completed' | 'failed';
  output?: string[];
  error?: string;
  metrics?: {
    predict_time?: number;
  };
}

// ─── API Calls ───

/**
 * Submit a product-to-model generation job to Fashn.ai.
 * Takes a garment product image and generates a model wearing it.
 */
export async function submitProductToModel(params: {
  /** Optional: when omitted, the look is generated purely from the prompt. */
  productImageUrl?: string;
  prompt: string;
  outputFormat?: 'png' | 'jpeg';
}): Promise<FashnRunResponse> {
  const inputs: Record<string, unknown> = {
    prompt: params.prompt,
    output_format: params.outputFormat || 'png',
    return_base64: false,
  };
  if (params.productImageUrl) {
    inputs.product_image = params.productImageUrl;
  }

  const response = await fetch(`${FASHN_API_BASE}/v1/run`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getApiKey()}`,
    },
    body: JSON.stringify({
      model_name: 'product-to-model',
      inputs,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Fashn API error (${response.status}): ${errorText}`);
  }

  return response.json();
}

/**
 * Submit a try-on-max job (when you have both a garment image and a model image).
 * Use this as an alternative approach if product-to-model doesn't meet fidelity needs.
 */
export async function submitTryOnMax(params: {
  productImageUrl: string;
  modelImageUrl: string;
  outputFormat?: 'png' | 'jpeg';
}): Promise<FashnRunResponse> {
  const response = await fetch(`${FASHN_API_BASE}/v1/run`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getApiKey()}`,
    },
    body: JSON.stringify({
      model_name: 'tryon-max',
      inputs: {
        product_image: params.productImageUrl,
        model_image: params.modelImageUrl,
        output_format: params.outputFormat || 'png',
        return_base64: false,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Fashn API error (${response.status}): ${errorText}`);
  }

  return response.json();
}

/**
 * Poll for the status of a prediction.
 * Returns the current status and output URLs when complete.
 */
export async function checkPredictionStatus(
  predictionId: string
): Promise<FashnStatusResponse> {
  const response = await fetch(`${FASHN_API_BASE}/v1/status/${predictionId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${getApiKey()}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Fashn status error (${response.status}): ${errorText}`);
  }

  return response.json();
}

/**
 * Poll until a prediction completes or fails.
 * Checks every 3 seconds, times out after 120 seconds.
 */
export async function waitForCompletion(
  predictionId: string,
  onProgress?: (status: FashnStatusResponse) => void,
  timeoutMs: number = 120_000,
  pollIntervalMs: number = 3_000
): Promise<FashnStatusResponse> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    const status = await checkPredictionStatus(predictionId);
    
    if (onProgress) {
      onProgress(status);
    }

    if (status.status === 'completed' || status.status === 'failed') {
      return status;
    }

    // Wait before next poll
    await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
  }

  throw new Error(`Prediction ${predictionId} timed out after ${timeoutMs / 1000}s`);
}

/**
 * Check remaining API credits.
 */
export async function getCreditsBalance(): Promise<{ credits: number }> {
  const response = await fetch(`${FASHN_API_BASE}/v1/credits`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${getApiKey()}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Fashn credits error (${response.status}): ${errorText}`);
  }

  return response.json();
}
