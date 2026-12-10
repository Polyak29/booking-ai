import { countOpenSlots } from "@/lib/booking/repository";
import { getDb } from "@/lib/db";
import { countChunks } from "@/lib/rag/search";

export async function GET() {
  try {
    await getDb();
    const [openSlots, chunks] = await Promise.all([
      countOpenSlots(),
      countChunks(),
    ]);

    return Response.json({
      ok: true,
      openSlots,
      documentChunks: chunks,
      hasLlmKey: Boolean(process.env.LLM_API_KEY),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "health failed";
    console.error("[health]", error);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
