import { NextResponse } from "next/server";
import { getAgentCard } from "@/lib/a2aRuntime";

export async function GET(_request: Request, context: { params: Promise<{ agentId: string }> }) {
  try {
    const { agentId } = await context.params;
    return NextResponse.json(await getAgentCard(agentId));
  } catch {
    return NextResponse.json({ error: "Agent not found." }, { status: 404 });
  }
}
