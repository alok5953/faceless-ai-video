import { NextRequest, NextResponse } from "next/server";
import { generateImage } from "@/lib/kie-client";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { prompt, apiKey, aspectRatio } = body as {
      prompt: string;
      apiKey: string;
      aspectRatio?: string;
    };

    if (!prompt || !apiKey) {
      return NextResponse.json(
        { error: "prompt and apiKey are required" },
        { status: 400 }
      );
    }

    const result = await generateImage(prompt, apiKey, aspectRatio);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
