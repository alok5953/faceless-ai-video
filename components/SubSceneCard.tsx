"use client";

import { useState } from "react";
import { useStudioStore } from "@/store/studio-store";
import type { FlatSubScene } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface Props {
  subScene: FlatSubScene;
  index: number;
  onGenerateSingle: (id: string) => void;
  isRunning: boolean;
}

const STATUS_LABELS: Record<string, string> = {
  idle: "Idle",
  "generating-start-image": "Generating start image...",
  "generating-end-image": "Generating end image...",
  "generating-video": "Generating video...",
  done: "Done",
  error: "Error",
};

const STATUS_VARIANTS: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  idle: "outline",
  "generating-start-image": "secondary",
  "generating-end-image": "secondary",
  "generating-video": "secondary",
  done: "default",
  error: "destructive",
};

export function SubSceneCard({ subScene, index, onGenerateSingle, isRunning }: Props) {
  const { subSceneStates } = useStudioStore();
  const state = subSceneStates[subScene.id];
  const [expanded, setExpanded] = useState(false);

  if (!state) return null;

  const isGenerating = state.status.startsWith("generating");

  return (
    <Card
      className={`transition-all ${
        state.status === "done"
          ? "border-green-500/40 bg-green-500/5"
          : state.status === "error"
          ? "border-destructive/40 bg-destructive/5"
          : isGenerating
          ? "border-blue-500/40 bg-blue-500/5"
          : ""
      }`}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-xs font-mono text-muted-foreground shrink-0">
              #{index + 1}
            </span>
            <CardTitle className="text-sm truncate">{subScene.description}</CardTitle>
            {subScene.isFirstInChain && (
              <Badge variant="outline" className="text-xs shrink-0">
                Chain start
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant={STATUS_VARIANTS[state.status]} className="text-xs">
              {STATUS_LABELS[state.status]}
            </Badge>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? "Hide" : "Details"}
            </Button>
            <Button
              size="sm"
              className="h-7 text-xs"
              disabled={isRunning || isGenerating}
              onClick={() => onGenerateSingle(subScene.id)}
              variant={state.status === "done" ? "outline" : "default"}
            >
              {state.status === "done" ? "Re-run" : "Generate"}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Progress indicators */}
        <div className="flex gap-2 flex-wrap">
          <FrameChip
            label="Start Image"
            url={state.startImageUrl}
            taskId={state.startTaskId}
            active={state.status === "generating-start-image"}
            inherited={!subScene.isFirstInChain}
          />
          <FrameChip
            label="End Image"
            url={state.endImageUrl}
            taskId={state.endTaskId}
            active={state.status === "generating-end-image"}
          />
          <VideoChip
            url={state.videoUrl}
            taskId={state.videoTaskId}
            active={state.status === "generating-video"}
          />
        </div>

        {state.error && (
          <p className="text-xs text-destructive font-mono bg-destructive/10 rounded p-2">
            Error: {state.error}
          </p>
        )}

        {expanded && (
          <div className="space-y-2 pt-1 border-t">
            <PromptBlock label="Start Image Prompt" text={subScene.startImagePrompt} />
            <PromptBlock label="End Image Prompt" text={subScene.endImagePrompt} />
            <PromptBlock label="Video Prompt" text={subScene.videoPrompt} />
            {subScene.narration && (
              <PromptBlock label="Narration" text={subScene.narration} />
            )}
            <p className="text-xs text-muted-foreground">
              Duration: {subScene.duration}s · Scene: {subScene.sceneTitle}
            </p>
          </div>
        )}

        {/* Generated media preview */}
        {(state.startImageUrl || state.endImageUrl || state.videoUrl) && (
          <div className="grid grid-cols-3 gap-2 pt-1 border-t">
            {state.startImageUrl && (
              <MediaThumb
                src={state.startImageUrl}
                label="Start"
                type="image"
              />
            )}
            {state.endImageUrl && (
              <MediaThumb
                src={state.endImageUrl}
                label="End"
                type="image"
              />
            )}
            {state.videoUrl && (
              <MediaThumb
                src={state.videoUrl}
                label="Video"
                type="video"
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FrameChip({
  label,
  url,
  taskId,
  active,
  inherited,
}: {
  label: string;
  url: string | null;
  taskId?: string | null;
  active: boolean;
  inherited?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-full border transition-colors ${
        url
          ? "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-400"
          : active
          ? "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400 animate-pulse"
          : "border-border text-muted-foreground"
      }`}
    >
      <span>{url ? "✓" : active ? "⟳" : "○"}</span>
      <span>{label}</span>
      {inherited && !url && (
        <span className="text-[10px] opacity-70">(inherited)</span>
      )}
    </div>
  );
}

function VideoChip({
  url,
  taskId,
  active,
}: {
  url: string | null;
  taskId?: string | null;
  active: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-full border transition-colors ${
        url
          ? "border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-400"
          : active
          ? "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400 animate-pulse"
          : "border-border text-muted-foreground"
      }`}
    >
      <span>{url ? "✓" : active ? "⟳" : "○"}</span>
      <span>Video</span>
    </div>
  );
}

function PromptBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">
        {label}
      </p>
      <p className="text-xs text-foreground/80 leading-relaxed">{text}</p>
    </div>
  );
}

function MediaThumb({
  src,
  label,
  type,
}: {
  src: string;
  label: string;
  type: "image" | "video";
}) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] text-muted-foreground text-center">{label}</p>
      {type === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={label}
          className="w-full aspect-video object-cover rounded border"
        />
      ) : (
        <video
          src={src}
          className="w-full aspect-video object-cover rounded border"
          controls
          muted
          loop
        />
      )}
      <a
        href={src}
        download
        target="_blank"
        rel="noopener noreferrer"
        className="block text-center text-[10px] text-muted-foreground hover:text-foreground underline"
      >
        Download
      </a>
    </div>
  );
}
