import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { approveTask } from "@/lib/tasks";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCurrentUser();
    const { id } = await context.params;
    const task = await approveTask(user.id, id);
    return NextResponse.json({ task });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Approval failed.";
    const status = message === "Authentication required" ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
