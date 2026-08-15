export interface SkinTone {
  id: string;
  label: string;
  hex: string;
  promptFragment: string;
}

export interface BodyType {
  id: string;
  label: string;
  promptFragment: string;
}

export interface ModelPreset {
  id: string;
  label: string;
  skinTone: SkinTone;
  bodyType: BodyType;
  promptFragment: string;
}

// ─── Skin Tone Categories ───
// Indian skin tones first (as requested), with expansion slots

export const SKIN_TONE_CATEGORIES: { label: string; tones: SkinTone[] }[] = [
  {
    label: 'Indian Skin Tones',
    tones: [
      { id: 'fair', label: 'Fair', hex: '#F5D6B8', promptFragment: 'fair Indian skin tone' },
      { id: 'wheatish', label: 'Wheatish', hex: '#D4A574', promptFragment: 'wheatish Indian skin tone, warm golden complexion' },
      { id: 'medium-brown', label: 'Medium Brown', hex: '#B07D56', promptFragment: 'medium brown Indian skin tone' },
      { id: 'dark-brown', label: 'Dark Brown', hex: '#8B5E3C', promptFragment: 'dark brown Indian skin tone' },
      { id: 'deep', label: 'Deep', hex: '#6B4226', promptFragment: 'deep dark Indian skin tone, rich dark complexion' },
    ],
  },
  {
    label: 'International',
    tones: [
      { id: 'east-asian', label: 'East Asian', hex: '#F0D0A8', promptFragment: 'East Asian skin tone' },
      { id: 'caucasian-light', label: 'Light European', hex: '#FAE0CC', promptFragment: 'light European skin tone' },
      { id: 'hispanic', label: 'Hispanic/Latino', hex: '#C8956C', promptFragment: 'Hispanic Latin American skin tone' },
      { id: 'african', label: 'African', hex: '#5C3A1E', promptFragment: 'dark African skin tone' },
    ],
  },
];

export const BODY_TYPES: BodyType[] = [
  { id: 'slim', label: 'Slim', promptFragment: 'slim build' },
  { id: 'athletic', label: 'Athletic', promptFragment: 'athletic fit build' },
  { id: 'average', label: 'Average', promptFragment: 'average build' },
  { id: 'plus', label: 'Plus Size', promptFragment: 'plus size curvy build' },
];

export const AGE_RANGES = [
  { id: 'young', label: '20-25', promptFragment: 'young woman in her early twenties' },
  { id: 'mid', label: '25-35', promptFragment: 'woman in her late twenties to early thirties' },
  { id: 'mature', label: '35-45', promptFragment: 'woman in her mid thirties to early forties' },
];

/**
 * Build a combined prompt fragment from selections.
 */
export function buildModelPrompt(
  skinToneId: string,
  bodyTypeId: string,
  ageRangeId: string = 'mid'
): string {
  const allTones = SKIN_TONE_CATEGORIES.flatMap(c => c.tones);
  const tone = allTones.find(t => t.id === skinToneId);
  const body = BODY_TYPES.find(b => b.id === bodyTypeId);
  const age = AGE_RANGES.find(a => a.id === ageRangeId);

  const parts: string[] = [];
  if (age) parts.push(age.promptFragment);
  if (tone) parts.push(tone.promptFragment);
  if (body) parts.push(body.promptFragment);
  parts.push('professional fashion model');
  parts.push('studio lighting, clean white/light grey background');
  parts.push('high quality fashion catalog photography, 4K, sharp focus');

  return parts.join(', ');
}

export function getSkinToneById(id: string): SkinTone | undefined {
  return SKIN_TONE_CATEGORIES.flatMap(c => c.tones).find(t => t.id === id);
}
