import type { KieTaskResult, KieTaskState } from "./types";

const KIE_BASE_URL = "https://api.kie.ai/api/v1";

// ============================================================
// Image Generation (Flux Kontext)
// ============================================================

export async function generateImage(
  prompt: string,
  apiKey: string,
  aspectRatio: string = "16:9"
): Promise<{ taskId: string }> {
  const res = await fetch(`${KIE_BASE_URL}/flux/kontext/generate`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt,
      aspectRatio,
      model: "flux-kontext-pro",
      outputFormat: "jpeg",
      safetyTolerance: 2,
    }),
  });

  const data = await res.json();

  if (!res.ok || data.code !== 200) {
    throw new Error(data.msg || `Image generation failed: ${res.status}`);
  }

  return { taskId: data.data.taskId };
}

// ============================================================
// Flux Kontext Task Status
// Endpoint: GET /flux/kontext/record-info?taskId=...
// Response uses successFlag (0=in-progress, 1=success) and
// data.response.resultImageUrl for the image URL
// ============================================================

export interface FluxTaskResult {
  /** 0 = in-progress, 1 = success, 2 = create failed, 3 = generate failed */
  successFlag: number;
  taskId: string;
  imageUrl: string | null;
  errorMessage: string | null;
}

export async function getFluxTaskStatus(
  taskId: string,
  apiKey: string
): Promise<FluxTaskResult> {
  const res = await fetch(
    `${KIE_BASE_URL}/flux/kontext/record-info?taskId=${encodeURIComponent(taskId)}`,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    }
  );

  const data = await res.json();

  if (!res.ok || data.code !== 200) {
    throw new Error(data.msg || `Flux status check failed: ${res.status}`);
  }

  const d = data.data;
  const successFlag: number = d.successFlag ?? 0;
  const imageUrl: string | null = d.response?.resultImageUrl ?? null;
  const errorMessage: string | null = d.errorMessage ?? null;

  return { successFlag, taskId, imageUrl, errorMessage };
}

// ============================================================
// Video Generation (Kling 3.0)
// Model: "kling-3.0/video"
// Uses image_urls array: first element = start frame, last = end frame.
// Duration: "3"–"15" seconds (string).
// Required params: sound, mode, multi_shots.
// ============================================================

export async function generateVideo(
  startImageUrl: string,
  endImageUrl: string,
  videoPrompt: string,
  duration: number,
  apiKey: string
): Promise<{ taskId: string }> {
  const res = await fetch(`${KIE_BASE_URL}/jobs/createTask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "kling-3.0/video",
      input: {
        prompt: videoPrompt,
        image_urls: [startImageUrl, endImageUrl],
        duration: String(duration),
        sound: false,
        mode: "std",
        multi_shots: false,
      },
    }),
  });

  const data = await res.json();

  if (!res.ok || data.code !== 200) {
    throw new Error(data.msg || `Video generation failed: ${res.status}`);
  }

  return { taskId: data.data.taskId };
}

// ============================================================
// Kling / Jobs Task Status
// Endpoint: GET /jobs/recordInfo?taskId=...
// Response uses data.state (string) and data.resultJson
// ============================================================

export async function getVideoTaskStatus(
  taskId: string,
  apiKey: string
): Promise<KieTaskResult> {
  const res = await fetch(
    `${KIE_BASE_URL}/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    }
  );

  const data = await res.json();

  if (!res.ok || data.code !== 200) {
    throw new Error(data.msg || `Video status check failed: ${res.status}`);
  }

  const state: KieTaskState = data.data.state;
  let resultUrls: string[] = [];

  if (state === "success" && data.data.resultJson) {
    try {
      const parsed =
        typeof data.data.resultJson === "string"
          ? JSON.parse(data.data.resultJson)
          : data.data.resultJson;
      resultUrls = parsed.resultUrls ?? [];
    } catch {
      // ignore parse errors
    }
  }

  return { state, taskId, resultUrls };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
