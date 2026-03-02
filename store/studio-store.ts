"use client";

import { create } from "zustand";
import type { VideoScript, SubSceneState, GenerationStatus, FlatSubScene } from "@/lib/types";
import { flattenSubScenes } from "@/lib/schema-validator";

interface StudioState {
  // Script
  script: VideoScript | null;
  flatSubScenes: FlatSubScene[];

  // API key (persisted in localStorage)
  apiKey: string;

  // Generation state per sub-scene id
  subSceneStates: Record<string, SubSceneState>;

  // Actions
  setScript: (script: VideoScript) => void;
  clearScript: () => void;
  setApiKey: (key: string) => void;
  updateSubSceneState: (id: string, patch: Partial<SubSceneState>) => void;
  resetGeneration: () => void;
  loadApiKeyFromStorage: () => void;
}

const DEFAULT_SUB_SCENE_STATE: SubSceneState = {
  startImageUrl: null,
  endImageUrl: null,
  videoUrl: null,
  startTaskId: null,
  endTaskId: null,
  videoTaskId: null,
  status: "idle",
  error: null,
};

export const useStudioStore = create<StudioState>((set, get) => ({
  script: null,
  flatSubScenes: [],
  apiKey: "",
  subSceneStates: {},

  setScript: (script) => {
    const flatSubScenes = flattenSubScenes(script);
    const subSceneStates: Record<string, SubSceneState> = {};
    flatSubScenes.forEach((s) => {
      subSceneStates[s.id] = { ...DEFAULT_SUB_SCENE_STATE };
    });
    set({ script, flatSubScenes, subSceneStates });
  },

  clearScript: () =>
    set({ script: null, flatSubScenes: [], subSceneStates: {} }),

  setApiKey: (key) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("kie_api_key", key);
    }
    set({ apiKey: key });
  },

  updateSubSceneState: (id, patch) =>
    set((state) => ({
      subSceneStates: {
        ...state.subSceneStates,
        [id]: { ...state.subSceneStates[id], ...patch },
      },
    })),

  resetGeneration: () => {
    const { flatSubScenes } = get();
    const subSceneStates: Record<string, SubSceneState> = {};
    flatSubScenes.forEach((s) => {
      subSceneStates[s.id] = { ...DEFAULT_SUB_SCENE_STATE };
    });
    set({ subSceneStates });
  },

  loadApiKeyFromStorage: () => {
    if (typeof window !== "undefined") {
      const key = localStorage.getItem("kie_api_key") ?? "";
      set({ apiKey: key });
    }
  },
}));
