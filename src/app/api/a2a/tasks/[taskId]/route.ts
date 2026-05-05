import { NextResponse } from "next/server";
import { isInternalA2ARequest } from "@/lib/a2aRuntime";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, context: { params: Promise<{ taskId: string }> }) {
  if (!isInternalA2ARequest(request)) {
    return NextResponse.json(
      { error: "A2A task lookup is internal-only in this MVP." },
      { status: 403 },
    );
  }

  const { taskId } = await context.params;
  const task = await prisma.meetingTask.findUnique({
    where: { id: taskId },
    include: {
      participants: true,
      messageLogs: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  return NextResponse.json({
    id: task.id,
    status: task.status,
    artifact: task.proposedSlotsJson,
    task,
  });
}
