"use client";

import { useRef, useState } from "react";
import { useStudioStore } from "@/store/studio-store";
import { validateScript, SAMPLE_SCRIPT } from "@/lib/schema-validator";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface Props {
  onImported: () => void;
}

export function ScriptImporter({ onImported }: Props) {
  const { setScript, clearScript } = useStudioStore();
  const [jsonText, setJsonText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleImport(text: string) {
    setErrors([]);
    setSuccess(false);
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      setErrors(["Invalid JSON: " + (text ? "Parse error" : "Empty input")]);
      return;
    }
    const result = validateScript(raw);
    if (!result.success) {
      setErrors(result.errors);
      return;
    }
    setScript(result.data);
    setSuccess(true);
    setTimeout(onImported, 600);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setJsonText(text);
      handleImport(text);
    };
    reader.readAsText(file);
  }

  function loadSample() {
    const text = JSON.stringify(SAMPLE_SCRIPT, null, 2);
    setJsonText(text);
    setErrors([]);
    setSuccess(false);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Import Script JSON</CardTitle>
          <CardDescription>
            Paste your Claude-generated script JSON or upload a{" "}
            <code className="text-xs bg-muted px-1 rounded">.json</code> file.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            className="font-mono text-xs min-h-72 resize-y"
            placeholder={JSON.stringify(
              {
                title: "My Video",
                scenes: [
                  {
                    id: "scene_1",
                    title: "Opening",
                    subScenes: [
                      {
                        id: "sub_1_1",
                        order: 1,
                        duration: 5,
                        description: "...",
                        startImagePrompt: "...",
                        endImagePrompt: "...",
                        videoPrompt: "...",
                      },
                    ],
                  },
                ],
              },
              null,
              2
            )}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
          />

          {errors.length > 0 && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 space-y-1">
              <p className="text-xs font-semibold text-destructive">
                Validation errors:
              </p>
              {errors.map((e, i) => (
                <p key={i} className="text-xs text-destructive font-mono">
                  • {e}
                </p>
              ))}
            </div>
          )}

          {success && (
            <div className="rounded-md border border-green-500/40 bg-green-500/10 p-3">
              <p className="text-xs font-semibold text-green-600 dark:text-green-400">
                Script imported successfully! Switching to Generate tab...
              </p>
            </div>
          )}

          <div className="flex gap-3 flex-wrap">
            <Button
              onClick={() => handleImport(jsonText)}
              disabled={!jsonText.trim()}
            >
              Import Script
            </Button>
            <Button
              variant="outline"
              onClick={() => fileRef.current?.click()}
            >
              Upload .json File
            </Button>
            <Button variant="ghost" onClick={loadSample}>
              Load Sample
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleFileUpload}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-muted/40">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Claude Prompt Template</CardTitle>
          <CardDescription className="text-xs">
            Use this prompt to generate a compatible script with Claude:
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
            {`Generate a faceless AI video script as JSON with this exact structure:
{
  "title": "string",
  "description": "string (optional)",
  "style": "cinematic | anime | realistic | etc.",
  "scenes": [
    {
      "id": "scene_1",
      "title": "Scene title",
      "continueFromPrevious": false,
      "subScenes": [
        {
          "id": "sub_1_1",
          "order": 1,
          "duration": 5,
          "description": "What happens in these 5 seconds",
          "startImagePrompt": "Detailed frame description for the START of this clip. Include style, lighting, composition. 16:9 cinematic.",
          "endImagePrompt": "Detailed frame description for the END of this clip. Should logically follow from the start.",
          "videoPrompt": "Describe the MOTION between start and end frames. Max 1000 chars. Be specific about movement, camera, action.",
          "narration": "Optional voice-over text for this segment"
        }
      ]
    }
  ]
}

Rules:
- duration must be 5 or 10 (Kling AI limitation)
- Each scene can have multiple subScenes (each is one video clip)
- continueFromPrevious: true means the first frame of this scene = last frame of previous scene
- startImagePrompt and endImagePrompt should be very detailed (lighting, mood, composition, style)
- videoPrompt should describe the transition/motion between the two frames

Topic: [YOUR TOPIC HERE]
Target duration: [X] seconds total
Style: [cinematic/etc]`}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
