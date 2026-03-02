import { NextRequest, NextResponse } from "next/server";
import { getVideoTaskStatus } from "@/lib/kie-client";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const taskId = searchParams.get("taskId");
    const apiKey = searchParams.get("apiKey");

    if (!taskId || !apiKey) {
      return NextResponse.json(
        { error: "taskId and apiKey are required" },
        { status: 400 }
      );
    }

    const result = await getVideoTaskStatus(taskId, apiKey);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
