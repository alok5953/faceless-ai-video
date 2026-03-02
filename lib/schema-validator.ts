import { z } from "zod";
import type { VideoScript, FlatSubScene } from "./types";

const SubSceneSchema = z.object({
  id: z.string().min(1, "Sub-scene id is required"),
  order: z.number().int().positive(),
  duration: z.number().int().min(3).max(15).default(5),
  description: z.string().min(1, "Sub-scene description is required"),
  startImagePrompt: z.string().min(10, "startImagePrompt must be at least 10 characters"),
  endImagePrompt: z.string().min(10, "endImagePrompt must be at least 10 characters"),
  videoPrompt: z
    .string()
    .min(10, "videoPrompt must be at least 10 characters")
    .max(1000, "videoPrompt must be at most 1000 characters (Kling limit)"),
  narration: z.string().optional(),
});

const SceneSchema = z.object({
  id: z.string().min(1, "Scene id is required"),
  title: z.string().min(1, "Scene title is required"),
  continueFromPrevious: z.boolean().optional().default(false),
  subScenes: z.array(SubSceneSchema).min(1, "Each scene must have at least one sub-scene"),
});

export const VideoScriptSchema = z.object({
  title: z.string().min(1, "Video title is required"),
  description: z.string().optional(),
  style: z.string().optional(),
  scenes: z.array(SceneSchema).min(1, "Script must have at least one scene"),
});

export type ValidationResult =
  | { success: true; data: VideoScript }
  | { success: false; errors: string[] };

export function validateScript(raw: unknown): ValidationResult {
  const result = VideoScriptSchema.safeParse(raw);
  if (result.success) {
    return { success: true, data: result.data as VideoScript };
  }
  const errors = result.error.issues.map(
    (issue) => `${issue.path.join(".")}: ${issue.message}`
  );
  return { success: false, errors };
}

/** Flatten all sub-scenes into an ordered list with chaining metadata */
export function flattenSubScenes(script: VideoScript): FlatSubScene[] {
  const flat: FlatSubScene[] = [];
  let globalPrevWasContinued = false;

  for (let si = 0; si < script.scenes.length; si++) {
    const scene = script.scenes[si];
    const continueFromPrev = si > 0 && (scene.continueFromPrevious ?? false);

    for (let ssi = 0; ssi < scene.subScenes.length; ssi++) {
      const sub = scene.subScenes[ssi];
      // First in chain = very first sub-scene overall, OR first sub-scene of a scene that doesn't continue
      const isFirstInChain = flat.length === 0 || (!continueFromPrev && ssi === 0);

      flat.push({
        ...sub,
        sceneId: scene.id,
        sceneTitle: scene.title,
        isFirstInChain,
      });
    }
  }

  return flat;
}

/** Sample JSON for the import placeholder */
export const SAMPLE_SCRIPT: VideoScript = {
  title: "The Rise of AI",
  description: "A short documentary about artificial intelligence",
  style: "cinematic",
  scenes: [
    {
      id: "scene_1",
      title: "Introduction",
      continueFromPrevious: false,
      subScenes: [
        {
          id: "sub_1_1",
          order: 1,
          duration: 5,
          description: "A lone server room at night",
          startImagePrompt:
            "A dark server room at night, rows of blinking LED lights, cool blue tones, cinematic 16:9",
          endImagePrompt:
            "Close-up of a single server blade glowing intensely, data flowing through fiber cables, cinematic 16:9",
          videoPrompt:
            "Camera slowly zooms into the server room, lights pulse rhythmically, a sense of quiet power building",
          narration: "In the silence of the night, something extraordinary stirs.",
        },
        {
          id: "sub_1_2",
          order: 2,
          duration: 5,
          description: "Data streams burst to life",
          startImagePrompt:
            "Close-up of a server blade glowing intensely, data flowing through fiber cables, cinematic 16:9",
          endImagePrompt:
            "Abstract visualization of data streams exploding outward from a central point, glowing particles, dark background",
          videoPrompt:
            "Data streams burst from the server, trails of light fan outward, accelerating toward the viewer",
          narration: "Billions of calculations per second. A mind awakens.",
        },
      ],
    },
  ],
};
