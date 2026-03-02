import { NextRequest, NextResponse } from "next/server";
import { generateVideo } from "@/lib/kie-client";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { startImageUrl, endImageUrl, videoPrompt, duration, apiKey } = body as {
      startImageUrl: string;
      endImageUrl: string;
      videoPrompt: string;
      duration: number;
      apiKey: string;
    };

    if (!startImageUrl || !endImageUrl || !videoPrompt || !apiKey) {
      return NextResponse.json(
        { error: "startImageUrl, endImageUrl, videoPrompt, and apiKey are required" },
        { status: 400 }
      );
    }

    const result = await generateVideo(
      startImageUrl,
      endImageUrl,
      videoPrompt,
      duration ?? 5,
      apiKey
    );
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
