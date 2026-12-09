import { countOpenSlots } from "@/lib/booking/repository";
import { getDb } from "@/lib/db";
import { countChunks } from "@/lib/rag/search";

export async function GET() {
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
}
