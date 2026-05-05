import { NextResponse } from "next/server";
import {
  handleA2AMessage,
  isInternalA2ARequest,
  type A2AMessagePayload,
} from "@/lib/a2aRuntime";

export async function POST(request: Request, context: { params: Promise<{ agentId: string }> }) {
  if (!isInternalA2ARequest(request)) {
    return NextResponse.json(
      { error: "A2A requests are internal-only in this MVP." },
      { status: 403 },
    );
  }

  try {
    const { agentId } = await context.params;
    const payload = (await request.json()) as A2AMessagePayload;
    const task = await handleA2AMessage(agentId, payload);
    return NextResponse.json(task);
  } catch (error) {
    const message = error instanceof Error ? error.message : "A2A message failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
