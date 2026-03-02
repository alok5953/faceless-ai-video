"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useStudioStore } from "@/store/studio-store";
import { ScriptImporter } from "@/components/ScriptImporter";
import { SceneTree } from "@/components/SceneTree";
import { GenerationControls } from "@/components/GenerationControls";
import { SettingsPanel } from "@/components/SettingsPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { FlatSubScene } from "@/lib/types";

export default function StudioPage() {
  const { script, flatSubScenes, subSceneStates } = useStudioStore();
  const [activeTab, setActiveTab] = useState("import");
  const [isRunning, setIsRunning] = useState(false);

  const doneSubScenes = flatSubScenes.filter(
    (ss) => subSceneStates[ss.id]?.status === "done"
  );

  const handleGenerateSingle = useCallback((id: string) => {
    window.dispatchEvent(
      new CustomEvent("generate-single", { detail: { id } })
    );
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b sticky top-0 z-10 bg-background/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <span className="text-lg font-bold tracking-tight">
              🎬 Faceless AI Video
            </span>
            {script && (
              <Badge variant="outline" className="text-xs">
                {script.title}
              </Badge>
            )}
          </div>
          <div className="flex-1" />
          <SettingsPanel />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="import">1. Import Script</TabsTrigger>
            <TabsTrigger value="generate" disabled={!script}>
              2. Generate
              {script && (
                <Badge variant="secondary" className="ml-2 text-xs">
                  {flatSubScenes.length} clips
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="preview" disabled={doneSubScenes.length === 0}>
              3. Preview
              {doneSubScenes.length > 0 && (
                <Badge className="ml-2 text-xs">{doneSubScenes.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Import */}
          <TabsContent value="import">
            <ScriptImporter onImported={() => setActiveTab("generate")} />
          </TabsContent>

          {/* Tab 2: Generate */}
          <TabsContent value="generate">
            {script ? (
              <div className="space-y-6">
                <div className="rounded-lg border bg-card p-4 space-y-3">
                  <GenerationControlsWithEvents
                    onRunningChange={setIsRunning}
                  />
                </div>
                <ScrollArea className="h-[calc(100vh-300px)]">
                  <SceneTree
                    onGenerateSingle={handleGenerateSingle}
                    isRunning={isRunning}
                  />
                </ScrollArea>
              </div>
            ) : (
              <div className="text-center py-20 text-muted-foreground">
                Import a script first to start generating.
              </div>
            )}
          </TabsContent>

          {/* Tab 3: Preview */}
          <TabsContent value="preview">
            <PreviewTab doneSubScenes={doneSubScenes} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

// ----------------------------------------------------------------
// Wrapper that wires the custom "generate-single" event to the
// single-run callback registered by GenerationControls
// ----------------------------------------------------------------

function GenerationControlsWithEvents({
  onRunningChange,
}: {
  onRunningChange: (v: boolean) => void;
}) {
  const singleRunRef = useRef<((id: string) => Promise<void>) | null>(null);

  useEffect(() => {
    async function handler(e: Event) {
      const id = (e as CustomEvent<{ id: string }>).detail.id;
      if (singleRunRef.current) {
        await singleRunRef.current(id);
      }
    }
    window.addEventListener("generate-single", handler);
    return () => window.removeEventListener("generate-single", handler);
  }, []);

  return (
    <GenerationControls
      onRunningChange={onRunningChange}
      onRegisterSingleRun={(fn) => {
        singleRunRef.current = fn;
      }}
    />
  );
}

// ----------------------------------------------------------------
// Preview Tab
// ----------------------------------------------------------------

function PreviewTab({ doneSubScenes }: { doneSubScenes: FlatSubScene[] }) {
  const { subSceneStates } = useStudioStore();

  const videoUrls = doneSubScenes
    .map((ss) => subSceneStates[ss.id]?.videoUrl)
    .filter((url): url is string => !!url);

  const ffmpegLines = videoUrls
    .map((_, i) => `file 'clip_${String(i + 1).padStart(2, "0")}.mp4'`)
    .join("\n");

  const ffmpegCommand = `# 1. Download each clip and rename them clip_01.mp4, clip_02.mp4, etc.\n# 2. Create clips.txt:\n${ffmpegLines}\n# 3. Merge:\nffmpeg -f concat -safe 0 -i clips.txt -c copy output.mp4`;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold mb-1">
          Generated Clips ({doneSubScenes.length})
        </h2>
        <p className="text-sm text-muted-foreground">
          All clips are in story order. Download individually or use the ffmpeg command below to merge.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {doneSubScenes.map((ss, i) => {
          const state = subSceneStates[ss.id];
          if (!state?.videoUrl) return null;
          return (
            <div key={ss.id} className="rounded-lg border overflow-hidden bg-card">
              <video
                src={state.videoUrl}
                className="w-full aspect-video object-cover"
                controls
                loop
                muted
              />
              <div className="p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-muted-foreground">
                      Clip {String(i + 1).padStart(2, "0")} · {ss.sceneTitle}
                    </p>
                    <p className="text-sm font-medium leading-tight">
                      {ss.description}
                    </p>
                  </div>
                  <a
                    href={state.videoUrl}
                    download={`clip_${String(i + 1).padStart(2, "0")}.mp4`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary underline shrink-0"
                  >
                    Download
                  </a>
                </div>
                {ss.narration && (
                  <p className="text-xs text-muted-foreground italic border-l-2 pl-2">
                    "{ss.narration}"
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {videoUrls.length > 1 && (
        <div className="rounded-lg border bg-muted/40 p-4 space-y-2">
          <p className="text-sm font-semibold">Merge with ffmpeg</p>
          <pre className="text-xs font-mono whitespace-pre-wrap text-muted-foreground bg-background rounded p-3 border overflow-x-auto">
            {ffmpegCommand}
          </pre>
        </div>
      )}
    </div>
  );
}
