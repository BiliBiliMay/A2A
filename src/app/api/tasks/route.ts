import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { createSchedulingTask, listTasksForUser } from "@/lib/tasks";

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const tasks = await listTasksForUser(user.id);
    return NextResponse.json({ tasks });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireCurrentUser();
    const body = await request.json();
    const rawPrompt = String(body.rawPrompt ?? "").trim();

    if (!rawPrompt) {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }

    const task = await createSchedulingTask(user.id, rawPrompt);
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "Request failed.";
  const status = message === "Authentication required" ? 401 : 500;
  return NextResponse.json({ error: message }, { status });
}
