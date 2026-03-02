"use client";

import { useStudioStore } from "@/store/studio-store";
import { SubSceneCard } from "@/components/SubSceneCard";
import { Separator } from "@/components/ui/separator";

interface Props {
  onGenerateSingle: (id: string) => void;
  isRunning: boolean;
}

export function SceneTree({ onGenerateSingle, isRunning }: Props) {
  const { script, flatSubScenes } = useStudioStore();

  if (!script) return null;

  // Group flat sub-scenes by scene
  const sceneIds = script.scenes.map((s) => s.id);

  return (
    <div className="space-y-8">
      {script.scenes.map((scene, si) => {
        const sceneSubScenes = flatSubScenes.filter(
          (ss) => ss.sceneId === scene.id
        );

        return (
          <div key={scene.id} className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-muted-foreground">
                  Scene {si + 1}
                </span>
                <h3 className="font-semibold">{scene.title}</h3>
                {scene.continueFromPrevious && (
                  <span className="text-xs text-muted-foreground italic">
                    ↳ continues from previous
                  </span>
                )}
              </div>
              <Separator className="flex-1" />
              <span className="text-xs text-muted-foreground shrink-0">
                {sceneSubScenes.length} clip{sceneSubScenes.length !== 1 ? "s" : ""}
              </span>
            </div>

            <div className="space-y-3 pl-4 border-l-2 border-muted">
              {sceneSubScenes.map((ss, idx) => {
                const globalIndex = flatSubScenes.findIndex((f) => f.id === ss.id);
                return (
                  <SubSceneCard
                    key={ss.id}
                    subScene={ss}
                    index={globalIndex}
                    onGenerateSingle={onGenerateSingle}
                    isRunning={isRunning}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
