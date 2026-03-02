"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useStudioStore } from "@/store/studio-store";
import type { FlatSubScene } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

const POLL_INTERVAL_MS = 3000;
const MAX_RETRIES = 120; // 6 minutes

// ============================================================
// Polling helpers (client-side, via Next.js API routes)
// ============================================================

async function kickImageGenerate(
  prompt: string,
  apiKey: string
): Promise<string> {
  const res = await fetch("/api/image/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, apiKey, aspectRatio: "16:9" }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Image generate failed");
  return data.taskId as string;
}

async function pollImageStatus(
  taskId: string,
  apiKey: string
): Promise<{ state: string; imageUrl?: string }> {
  const res = await fetch(
    `/api/image/status?taskId=${encodeURIComponent(taskId)}&apiKey=${encodeURIComponent(apiKey)}`
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Status check failed");
  return {
    state: data.state,
    imageUrl: data.imageUrl ?? undefined,
  };
}

async function kickVideoGenerate(
  startImageUrl: string,
  endImageUrl: string,
  videoPrompt: string,
  duration: number,
  apiKey: string
): Promise<string> {
  const res = await fetch("/api/video/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ startImageUrl, endImageUrl, videoPrompt, duration, apiKey }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Video generate failed");
  return data.taskId as string;
}

async function pollVideoStatus(
  taskId: string,
  apiKey: string
): Promise<{ state: string; videoUrl?: string }> {
  const res = await fetch(
    `/api/video/status?taskId=${encodeURIComponent(taskId)}&apiKey=${encodeURIComponent(apiKey)}`
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Status check failed");
  return {
    state: data.state,
    videoUrl: data.resultUrls?.[0] ?? undefined,
  };
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

async function waitForTask(
  taskId: string,
  apiKey: string,
  type: "image" | "video",
  signal: AbortSignal
): Promise<string> {
  for (let i = 0; i < MAX_RETRIES; i++) {
    if (signal.aborted) throw new Error("Cancelled");
    await sleep(POLL_INTERVAL_MS);
    if (signal.aborted) throw new Error("Cancelled");

    if (type === "image") {
      const result = await pollImageStatus(taskId, apiKey);
      if (result.state === "success") {
        if (!result.imageUrl) throw new Error("No image URL returned");
        return result.imageUrl;
      }
      if (result.state === "fail") throw new Error("Task failed");
    } else {
      const result = await pollVideoStatus(taskId, apiKey);
      if (result.state === "success") {
        if (!result.videoUrl) throw new Error("No video URL returned");
        return result.videoUrl;
      }
      if (result.state === "fail") throw new Error("Task failed");
    }
    // waiting | queuing | generating → keep polling
  }
  throw new Error("Timed out");
}

// ============================================================
// Main generation pipeline for one sub-scene
// ============================================================

async function generateSubScene(
  subScene: FlatSubScene,
  apiKey: string,
  existingStartImageUrl: string | null,
  signal: AbortSignal,
  onStatusUpdate: (
    status: string,
    taskId?: string,
    urls?: Partial<{
      startImageUrl: string;
      endImageUrl: string;
      videoUrl: string;
      startTaskId: string;
      endTaskId: string;
      videoTaskId: string;
    }>
  ) => void
): Promise<{ startImageUrl: string; endImageUrl: string; videoUrl: string }> {
  let startImageUrl = existingStartImageUrl;

  // Step 1: Generate start image (only if chain start and not inherited)
  if (subScene.isFirstInChain || !startImageUrl) {
    onStatusUpdate("generating-start-image");
    const startTaskId = await kickImageGenerate(subScene.startImagePrompt, apiKey);
    onStatusUpdate("generating-start-image", startTaskId, { startTaskId });
    startImageUrl = await waitForTask(startTaskId, apiKey, "image", signal);
    onStatusUpdate("generating-start-image", startTaskId, { startImageUrl });
  }

  // Step 2: Generate end image
  onStatusUpdate("generating-end-image");
  const endTaskId = await kickImageGenerate(subScene.endImagePrompt, apiKey);
  onStatusUpdate("generating-end-image", endTaskId, { endTaskId });
  const endImageUrl = await waitForTask(endTaskId, apiKey, "image", signal);
  onStatusUpdate("generating-end-image", endTaskId, { endImageUrl });

  // Step 3: Generate video
  onStatusUpdate("generating-video");
  const videoTaskId = await kickVideoGenerate(
    startImageUrl!,
    endImageUrl,
    subScene.videoPrompt,
    subScene.duration ?? 5,
    apiKey
  );
  onStatusUpdate("generating-video", videoTaskId, { videoTaskId });
  const videoUrl = await waitForTask(videoTaskId, apiKey, "video", signal);

  return { startImageUrl: startImageUrl!, endImageUrl, videoUrl };
}

// ============================================================
// Component
// ============================================================

interface Props {
  onRunningChange: (running: boolean) => void;
  onRegisterSingleRun?: (fn: (id: string) => Promise<void>) => void;
}

export function GenerationControls({ onRunningChange, onRegisterSingleRun }: Props) {
  const { apiKey, flatSubScenes, subSceneStates, updateSubSceneState, resetGeneration } =
    useStudioStore();
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const doneCount = flatSubScenes.filter(
    (ss) => subSceneStates[ss.id]?.status === "done"
  ).length;

  function setRunning(v: boolean) {
    setIsRunning(v);
    onRunningChange(v);
  }

  const runSingleSubScene = useCallback(
    async (id: string) => {
      if (!apiKey) return;
      const subScene = flatSubScenes.find((ss) => ss.id === id);
      if (!subScene) return;

      // Find the previous sub-scene's end image for chaining
      const idx = flatSubScenes.findIndex((ss) => ss.id === id);
      let inheritedStartUrl: string | null = null;
      if (!subScene.isFirstInChain && idx > 0) {
        inheritedStartUrl = subSceneStates[flatSubScenes[idx - 1].id]?.endImageUrl ?? null;
      }

      const abort = new AbortController();
      abortRef.current = abort;
      setRunning(true);
      updateSubSceneState(id, { status: "generating-start-image", error: null });

      try {
        const result = await generateSubScene(
          subScene,
          apiKey,
          inheritedStartUrl,
          abort.signal,
          (status, _taskId, urls) => {
            updateSubSceneState(id, {
              status: status as any,
              ...urls,
            });
          }
        );
        updateSubSceneState(id, {
          status: "done",
          startImageUrl: result.startImageUrl,
          endImageUrl: result.endImageUrl,
          videoUrl: result.videoUrl,
        });
      } catch (err: unknown) {
        if ((err as Error).message === "Cancelled") {
          updateSubSceneState(id, { status: "idle", error: null });
        } else {
          updateSubSceneState(id, {
            status: "error",
            error: (err as Error).message,
          });
        }
      } finally {
        setRunning(false);
        abortRef.current = null;
      }
    },
    [apiKey, flatSubScenes, subSceneStates, updateSubSceneState]
  );

  // Register single-run callback so parent can trigger it via custom event
  useEffect(() => {
    if (onRegisterSingleRun) {
      onRegisterSingleRun(runSingleSubScene);
    }
  }, [onRegisterSingleRun, runSingleSubScene]);

  const runAll = useCallback(async () => {
    if (!apiKey || flatSubScenes.length === 0) return;
    const abort = new AbortController();
    abortRef.current = abort;
    setRunning(true);
    setProgress(0);

    let lastEndImageUrl: string | null = null;
    let completed = 0;

    for (const subScene of flatSubScenes) {
      if (abort.signal.aborted) break;

      // Inherit start image from previous unless it's a chain start
      const inheritedStart = subScene.isFirstInChain ? null : lastEndImageUrl;

      updateSubSceneState(subScene.id, {
        status: "generating-start-image",
        error: null,
        startImageUrl: inheritedStart ?? subSceneStates[subScene.id]?.startImageUrl ?? null,
      });

      try {
        const result = await generateSubScene(
          subScene,
          apiKey,
          inheritedStart,
          abort.signal,
          (status, _taskId, urls) => {
            updateSubSceneState(subScene.id, {
              status: status as any,
              ...urls,
            });
          }
        );
        updateSubSceneState(subScene.id, {
          status: "done",
          startImageUrl: result.startImageUrl,
          endImageUrl: result.endImageUrl,
          videoUrl: result.videoUrl,
        });
        lastEndImageUrl = result.endImageUrl;
      } catch (err: unknown) {
        if ((err as Error).message === "Cancelled") {
          updateSubSceneState(subScene.id, { status: "idle", error: null });
          break;
        }
        updateSubSceneState(subScene.id, {
          status: "error",
          error: (err as Error).message,
        });
        // Continue to next sub-scene even if one fails, reset chain
        lastEndImageUrl = null;
      }

      completed++;
      setProgress(Math.round((completed / flatSubScenes.length) * 100));
    }

    setRunning(false);
    abortRef.current = null;
  }, [apiKey, flatSubScenes, subSceneStates, updateSubSceneState]);

  function handleStop() {
    abortRef.current?.abort();
  }

  const noKey = !apiKey;
  const noScript = flatSubScenes.length === 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <Button
          onClick={runAll}
          disabled={isRunning || noKey || noScript}
          size="sm"
        >
          {isRunning ? "Generating..." : "Generate All"}
        </Button>
        {isRunning && (
          <Button variant="destructive" size="sm" onClick={handleStop}>
            Stop
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          disabled={isRunning}
          onClick={resetGeneration}
        >
          Reset All
        </Button>
        <span className="text-xs text-muted-foreground ml-auto">
          {doneCount} / {flatSubScenes.length} clips done
        </span>
      </div>

      {isRunning && (
        <div className="space-y-1">
          <Progress value={progress} className="h-1.5" />
          <p className="text-xs text-muted-foreground">
            {progress}% complete — polling every {POLL_INTERVAL_MS / 1000}s
          </p>
        </div>
      )}

      {noKey && (
        <p className="text-xs text-destructive">
          Add your kie.ai API key above to start generating.
        </p>
      )}
    </div>
  );
}

// Export so studio page can pass it to SceneTree
export type { Props as GenerationControlsProps };
export { generateSubScene };
