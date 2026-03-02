import { NextRequest, NextResponse } from "next/server";
import { getFluxTaskStatus } from "@/lib/kie-client";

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

    const result = await getFluxTaskStatus(taskId, apiKey);

    // Normalize to a simple shape the client can consume:
    // successFlag 0 = in-progress, 1 = success, 2/3 = failed
    const isSuccess = result.successFlag === 1;
    const isFailed = result.successFlag === 2 || result.successFlag === 3;

    return NextResponse.json({
      state: isSuccess ? "success" : isFailed ? "fail" : "generating",
      imageUrl: result.imageUrl,
      errorMessage: result.errorMessage,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
