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

/** Too common for lexical RAG — matched «зубы как обычно» on a blood-test query. */
const STOPWORDS = new Set([
  "как",
  "что",
  "это",
  "для",
  "или",
  "при",
  "без",
  "если",
  "нужно",
  "можно",
  "есть",
  "будет",
  "после",
  "перед",
  "между",
  "через",
  "также",
  "только",
  "меня",
  "мне",
  "вас",
  "вам",
  "они",
  "она",
  "они",
]);

/** Crude RU stemming so «крови» hits «кровь», «подготовиться» hits «подготовка». */
function stemRu(token: string): string {
  let t = token;
  const suffixes = [
    "ться",
    "тся",
    "ами",
    "ями",
    "иями",
    "ов",
    "ев",
    "ей",
    "ом",
    "ем",
    "ой",
    "ей",
    "ую",
    "юю",
    "ая",
    "яя",
    "ие",
    "ые",
    "ий",
    "ый",
    "ое",
    "ее",
    "ам",
    "ям",
    "ах",
    "ях",
    "ии",
    "ия",
    "ие",
    "ов",
    "ей",
    "и",
    "ы",
    "у",
    "ю",
    "а",
    "я",
    "е",
    "о",
  ];
  for (const s of suffixes) {
    if (t.length - s.length >= 4 && t.endsWith(s)) {
      t = t.slice(0, -s.length);
      break;
    }
  }
  return t;
}

function tokenize(query: string): string[] {
  const raw = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .map((t) => t.trim())
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));

  const out = new Set<string>();
  for (const token of raw) {
    out.add(token);
    const stem = stemRu(token);
    if (stem.length > 2) out.add(stem);
  }
  return [...out];
}

function scoreHay(hay: string, tokens: string[], weight: number): number {
  let score = 0;
  for (const token of tokens) {
    if (hay.includes(token)) score += weight;
  }
  return score;
}

/**
 * Lexical RAG (portfolio demo). Same citation UI if later switched to pgvector.
 * Filters stopwords and drops weak hits so «как» does not pull dentistry on a blood query.
 */
export async function searchClinicDocs(
  query: string,
  limit = 3,
): Promise<Citation[]> {
  const db = await getDb();
  const tokens = tokenize(query);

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
      const score =
        scoreHay(hay, tokens, 2) + scoreHay(titleHay, tokens, 4);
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
    .sort((a, b) => b.score - a.score);

  if (!scored.length) return [];

  const best = scored[0].score;
  // Keep near-duplicates of the best hit; drop weak accidental matches.
  const relevant = scored.filter((r) => r.score >= Math.max(4, best * 0.5));

  return relevant.slice(0, limit);
}

export async function countChunks() {
  const db = await getDb();
  const [row] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(documentChunks);
  return row?.value ?? 0;
}
