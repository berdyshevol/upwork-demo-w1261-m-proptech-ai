import { execute, normalizePlan, rulesPlan } from "@/lib/agent";
import { MAX_QUESTION } from "@/lib/tasks";
import { sanitizeTouches } from "@/lib/touches";

/**
 * Runs the agent's tools server-side, deterministically. The browser sends the
 * question, optionally a plan the model produced, and the visitor's logged
 * touches (from localStorage). An invalid or missing plan falls back to the
 * rules planner. Nothing is stored.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { question?: unknown; plan?: unknown; touches?: unknown } | null;
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, MAX_QUESTION) : "";
  if (!question) return Response.json({ error: "Ask a question first." }, { status: 400 });
  const modelPlan = body?.plan ? normalizePlan(body.plan) : null;
  const plan = modelPlan ?? rulesPlan(question);
  const result = execute(plan, sanitizeTouches(body?.touches));
  return Response.json({ planner: modelPlan ? "model" : "rules", ...result }, { headers: { "cache-control": "no-store" } });
}
