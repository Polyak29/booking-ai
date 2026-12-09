import { eq, sql } from "drizzle-orm";
import { getDb } from "../db";
import { documentChunks, documents } from "../db/schema";

export type Citation = {
  documentId: string;
  title: string;
  sourcePath: string;
  chunkIndex: number;
  excerpt: string;
  score: number;
};

/**
 * Lexical RAG first (plan: vector search is optional second queue).
 * Same citation UI whether later switched to pgvector.
 */
export async function searchClinicDocs(query: string, limit = 3): Promise<Citation[]> {
  const db = await getDb();
  const tokens = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .map((t) => t.trim())
    .filter((t) => t.length > 2);

  if (!tokens.length) {
    return [];
  }

  const rows = await db
    .select({
      documentId: documents.id,
      title: documents.title,
      sourcePath: documents.sourcePath,
      chunkIndex: documentChunks.chunkIndex,
      content: documentChunks.content,
    })
    .from(documentChunks)
    .innerJoin(documents, eq(documentChunks.documentId, documents.id));

  const scored = rows
    .map((row) => {
      const hay = row.content.toLowerCase();
      const titleHay = row.title.toLowerCase();
      let score = 0;
      for (const token of tokens) {
        if (hay.includes(token)) score += 2;
        if (titleHay.includes(token)) score += 3;
      }
      return {
        documentId: row.documentId,
        title: row.title,
        sourcePath: row.sourcePath,
        chunkIndex: row.chunkIndex,
        excerpt: row.content.slice(0, 320),
        score,
      };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored;
}

export async function countChunks() {
  const db = await getDb();
  const [row] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(documentChunks);
  return row?.value ?? 0;
}
