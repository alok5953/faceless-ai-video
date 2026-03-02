// ============================================================
// JSON Script Schema Types
// ============================================================

export interface SubScene {
  id: string;
  order: number;
  duration: number; // Kling 3.0 supports 3–15 seconds
  description: string;
  startImagePrompt: string;
  endImagePrompt: string;
  videoPrompt: string;
  narration?: string;
}

export interface Scene {
  id: string;
  title: string;
  continueFromPrevious?: boolean; // if true, start image = previous scene's last end image
  subScenes: SubScene[];
}

export interface VideoScript {
  title: string;
  description?: string;
  style?: string;
  scenes: Scene[];
}

// ============================================================
// Generation State Types
// ============================================================

export type GenerationStatus =
  | "idle"
  | "generating-start-image"
  | "generating-end-image"
  | "generating-video"
  | "done"
  | "error";

export interface SubSceneState {
  startImageUrl: string | null;
  endImageUrl: string | null;
  videoUrl: string | null;
  startTaskId: string | null;
  endTaskId: string | null;
  videoTaskId: string | null;
  status: GenerationStatus;
  error: string | null;
}

// ============================================================
// kie.ai API Types
// ============================================================

export type KieTaskState = "waiting" | "queuing" | "generating" | "success" | "fail";

export interface KieTaskResult {
  state: KieTaskState;
  taskId: string;
  resultUrls: string[];
}

// ============================================================
// Flat sub-scene list for easy iteration
// ============================================================

export interface FlatSubScene extends SubScene {
  sceneId: string;
  sceneTitle: string;
  isFirstInChain: boolean; // generates fresh start image
}
