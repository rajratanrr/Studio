export interface PosePreset {
  id: string;
  label: string;
  description: string;
  icon: string;
  promptFragment: string;
  /** URL to a reference image that guides the pose/composition */
  referenceHint: string;
}

export const POSE_PRESETS: PosePreset[] = [
  {
    id: 'front',
    label: 'Front View',
    description: 'Facing camera, standard catalog pose',
    icon: '👤',
    promptFragment: 'standing facing the camera straight on, arms relaxed at sides, natural confident pose, full body shot',
    referenceHint: 'front-facing model shot',
  },
  {
    id: 'left-45',
    label: 'Left 45°',
    description: 'Three-quarter turn to the left',
    icon: '↙️',
    promptFragment: 'standing at a 45 degree angle turned to the left, three-quarter view, showing garment side detail, full body shot',
    referenceHint: 'three-quarter left turn model shot',
  },
  {
    id: 'right-profile',
    label: 'Right Profile',
    description: 'Full side view from the right',
    icon: '➡️',
    promptFragment: 'standing in full right side profile view, 90 degree turn showing garment silhouette, full body shot',
    referenceHint: 'right side profile model shot',
  },
  {
    id: 'back',
    label: 'Back View',
    description: 'Turned away from camera',
    icon: '🔄',
    promptFragment: 'standing with back facing the camera, showing the back of the garment, looking slightly over shoulder, full body shot',
    referenceHint: 'model back view shot',
  },
  {
    id: 'close-up',
    label: 'Fabric Close-Up',
    description: 'Detailed fabric & texture shot',
    icon: '🔍',
    promptFragment: 'close-up shot focusing on the fabric texture and print detail of the garment, showing material quality and weave, cropped tight on torso',
    referenceHint: 'fabric detail close-up',
  },
];

export function getPoseById(id: string): PosePreset | undefined {
  return POSE_PRESETS.find(p => p.id === id);
}
