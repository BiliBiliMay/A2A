import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { cancelTask } from "@/lib/tasks";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCurrentUser();
    const { id } = await context.params;
    const task = await cancelTask(user.id, id);
    return NextResponse.json({ task });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cancellation failed.";
    const status = message === "Authentication required" ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
