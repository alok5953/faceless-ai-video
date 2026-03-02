# Faceless AI Video Studio

A Next.js web app for generating long-form, faceless AI videos from structured JSON scripts. Define scenes and sub-scenes, and the studio automatically generates start/end keyframe images and animates them into video clips using [kie.ai](https://kie.ai) APIs.

## How It Works

1. **Write a script** — paste or upload a JSON file describing your video as a sequence of scenes and sub-scenes, each with image prompts and a motion prompt
2. **Generate** — the studio runs a sequential pipeline per clip:
   - Generate a **start keyframe** image (Flux Kontext Pro)
   - Generate an **end keyframe** image (Flux Kontext Pro)
   - Animate between them as a **video clip** (Kling 3.0, native start + end frame control)
3. **Chain scenes** — the end image of each clip becomes the start image of the next, creating visual continuity across the full video
4. **Preview** — watch individual clips or the full sequence in the browser

No database. All state is in-memory for the session; your API key is saved to `localStorage`.

## APIs Used

| Service | Model | Purpose |
|---------|-------|---------|
| [kie.ai Flux Kontext](https://kie.ai) | `flux-kontext-pro` | Keyframe image generation |
| [kie.ai Kling 3.0](https://kie.ai/kling-3-0) | `kling-3.0/video` | Image-to-video with start + end frame |

You need a **kie.ai API key** to use the studio. Enter it in the Settings panel — it's never sent to any server other than `api.kie.ai`.

## Tech Stack

- **Next.js 16** (App Router) + **TypeScript**
- **Tailwind CSS v4** + **shadcn/ui**
- **Zustand v5** — client state
- **Zod v4** — script validation

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000/studio](http://localhost:3000/studio).

No `.env` file needed — the kie.ai API key is entered in the UI and stored in `localStorage`.

## Script Schema

Scripts are JSON files with this structure:

```json
{
  "title": "My Video",
  "description": "Optional description",
  "style": "cinematic",
  "scenes": [
    {
      "id": "scene_1",
      "title": "Introduction",
      "continueFromPrevious": false,
      "subScenes": [
        {
          "id": "sub_1_1",
          "order": 1,
          "duration": 5,
          "description": "What this clip shows",
          "startImagePrompt": "Detailed prompt for the opening frame",
          "endImagePrompt": "Detailed prompt for the closing frame",
          "videoPrompt": "Describe the motion between the two frames (max 1000 chars)",
          "narration": "Optional voice-over text"
        }
      ]
    }
  ]
}
```

**Field notes:**
- `duration` — clip length in seconds, `3`–`15` (Kling 3.0 range)
- `continueFromPrevious: true` — reuse the previous scene's last frame as this scene's first frame (no extra image API call)
- `startImagePrompt` / `endImagePrompt` — min 10 characters each
- `videoPrompt` — max 1000 characters (Kling limit)

## Project Structure

```
app/
  studio/page.tsx           # 3-tab UI: Import → Generate → Preview
  api/
    image/generate/         # Proxy → Flux Kontext generate
    image/status/           # Proxy → Flux Kontext record-info
    video/generate/         # Proxy → Kling 3.0 createTask
    video/status/           # Proxy → Kling jobs/recordInfo
components/
  GenerationControls.tsx    # Pipeline orchestration + polling
  SubSceneCard.tsx          # Per-clip card (status, images, video)
  SceneTree.tsx             # Scene grouping view
  ScriptImporter.tsx        # JSON paste / file upload + AI prompt template
  SettingsPanel.tsx         # API key input
lib/
  types.ts                  # TypeScript interfaces
  schema-validator.ts       # Zod validation + flattenSubScenes()
  kie-client.ts             # kie.ai API wrapper
store/
  studio-store.ts           # Zustand store
```

## Chaining Logic

- **First sub-scene** of a chain (or a scene with `continueFromPrevious: false`): generates both start and end images
- **All subsequent sub-scenes**: inherits the previous clip's end image as its start image (no extra API call), only generates a new end image
- This keeps characters and environments consistent across the full video without manual prompt stitching

## Approximate Costs (kie.ai)

| Operation | Cost |
|-----------|------|
| Image (Flux Kontext Pro) | ~$0.04–0.06 per image |
| Video std, no audio | ~$0.10 / second |
| Video pro, no audio | ~$0.135 / second |

A 5-clip script (5s each, std mode) uses ~2 extra images for chaining = roughly **$2.50–3.00** in credits.
