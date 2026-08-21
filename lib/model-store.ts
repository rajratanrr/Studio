/**
 * Model Library store — client-side, persisted to localStorage.
 *
 * The app has no database and is deployed on a serverless host (read-only FS),
 * so the user's saved models live in the browser. Each model carries a face +
 * one or more pose photos; selected photos become the "shots" we dress with a
 * garment via Fashn `tryon-max` (see lib/fashn-client.ts).
 *
 * Images are downscaled to a JPEG data URI before storage — raw uploads blow
 * the ~5 MB localStorage quota and bloat request bodies. IndexedDB is the
 * upgrade path if a library ever outgrows localStorage.
 */

import { v4 as uuidv4 } from 'uuid';

// ─── Types ───

export interface ModelPhoto {
  id: string;
  /** Human label for the pose, e.g. "Front", "Left 45°" */
  label: string;
  /** Downscaled JPEG data URI (the face + position reference) */
  imageDataUri: string;
}

export interface StudioModel {
  id: string;
  name: string;
  /** Optional free-form tag, e.g. "ethnic-wear", "editorial" */
  tag?: string;
  photos: ModelPhoto[];
  createdAt: number;
}

const STORAGE_KEY = 'dusky.models.v1';

function isBrowser(): boolean {
  return typeof window !== 'undefined' && !!window.localStorage;
}

export function newId(): string {
  return uuidv4();
}

// ─── Persistence ───

export function loadModels(): StudioModel[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Basic shape guard — drop anything malformed rather than crash the UI.
    return parsed.filter(
      (m): m is StudioModel =>
        !!m && typeof m.id === 'string' && typeof m.name === 'string' && Array.isArray(m.photos)
    );
  } catch {
    return [];
  }
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

export function saveModels(models: StudioModel[]): SaveResult {
  if (!isBrowser()) return { ok: false, error: 'localStorage is unavailable.' };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(models));
    return { ok: true };
  } catch (e) {
    // Most commonly QuotaExceededError once several photos are stored.
    const msg =
      e instanceof Error && /quota/i.test(e.message)
        ? 'Browser storage is full. Delete a model or use fewer/smaller photos.'
        : 'Could not save to browser storage.';
    return { ok: false, error: msg };
  }
}

// ─── Pure list transforms (page owns state; these return new arrays) ───

/** Insert a new model or replace the existing one with the same id. */
export function upsertModel(models: StudioModel[], model: StudioModel): StudioModel[] {
  const idx = models.findIndex((m) => m.id === model.id);
  if (idx === -1) return [...models, model];
  const next = models.slice();
  next[idx] = model;
  return next;
}

export function removeModel(models: StudioModel[], id: string): StudioModel[] {
  return models.filter((m) => m.id !== id);
}

// ─── Image processing ───

/**
 * Load an image file, downscale it so its longest edge is <= maxPx, and return
 * a JPEG data URI. Keeps localStorage and request payloads small.
 */
export function downscaleImage(file: File, maxPx = 1024, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      if (width > maxPx || height > maxPx) {
        if (width >= height) {
          height = Math.round(height * (maxPx / width));
          width = maxPx;
        } else {
          width = Math.round(width * (maxPx / height));
          height = maxPx;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas is not supported in this browser.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read that image file.'));
    };

    img.src = objectUrl;
  });
}
