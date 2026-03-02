"use client";

import { useEffect, useState } from "react";
import { useStudioStore } from "@/store/studio-store";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function SettingsPanel() {
  const { apiKey, setApiKey, loadApiKeyFromStorage } = useStudioStore();
  const [inputKey, setInputKey] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadApiKeyFromStorage();
  }, [loadApiKeyFromStorage]);

  useEffect(() => {
    setInputKey(apiKey);
  }, [apiKey]);

  function handleSave() {
    setApiKey(inputKey.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <div className="flex items-center gap-2 flex-1 min-w-64">
        <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
          kie.ai API Key
        </span>
        <Input
          type="password"
          placeholder="Enter your kie.ai API key"
          value={inputKey}
          onChange={(e) => setInputKey(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSave()}
          className="font-mono text-sm"
        />
        <Button size="sm" onClick={handleSave} disabled={!inputKey.trim()}>
          Save
        </Button>
      </div>
      {apiKey && (
        <Badge variant={saved ? "default" : "secondary"} className="text-xs">
          {saved ? "Saved!" : "Key set"}
        </Badge>
      )}
      {!apiKey && (
        <Badge variant="destructive" className="text-xs">
          No key set
        </Badge>
      )}
    </div>
  );
}
