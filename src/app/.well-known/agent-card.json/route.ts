import { NextResponse } from "next/server";
import { getAppAgentCard } from "@/lib/a2aRuntime";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getAppAgentCard());
}
