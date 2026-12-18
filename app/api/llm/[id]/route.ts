import { cookies } from "next/headers";
import { pollJob } from "@/lib/gateway";
import { HANDLE_COOKIE_PREFIX, isHandle, verifyCookie } from "@/lib/handle";

const MAX_OUTPUT_CHARS = 3000; // server-side cap on model text returned to the browser

/** One status check of a shared-model job. Only the browser holding the signed cookie can poll. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: handle } = await ctx.params;
  const headers = { "cache-control": "no-store" };
  if (!isHandle(handle)) return Response.json({ status: "error", message: "Not found." }, { status: 404, headers });
  const jar = await cookies();
  const name = `${HANDLE_COOKIE_PREFIX}${handle}`;
  const value = jar.get(name)?.value;
  if (!value) return Response.json({ status: "error", message: "Not found." }, { status: 404, headers });
  const secret = process.env.DEMO_HANDLE_SECRET;
  if (!secret) return Response.json({ status: "error", message: "Shared model is off." }, { status: 503, headers });
  const verified = verifyCookie(secret, handle, value);
  if (!verified.ok) {
    return Response.json({ status: "error", message: verified.status === 403 ? "Forbidden." : "Not found." }, { status: verified.status, headers });
  }
  const result = await pollJob(process.env.DEMO_LLM_URL, verified.jobId);
  if (result.status === "running") return Response.json({ status: "running" }, { headers });
  jar.delete({ name, path: "/api/llm" });
  if (result.status === "error") return Response.json({ status: "error", message: result.message }, { headers });
  return Response.json({ status: "done", text: result.response.slice(0, MAX_OUTPUT_CHARS) }, { headers });
}
