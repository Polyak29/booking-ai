import "dotenv/config";
import { getDb } from "../src/lib/db";
import { searchClinicDocs } from "../src/lib/rag/search";

async function main() {
  await getDb();
  const rows = await searchClinicDocs("Как подготовиться к анализам крови?");
  console.log(rows.map((r) => ({ title: r.title, score: r.score })));
  if (rows.some((r) => /стомат|зуб/i.test(r.title + r.excerpt))) {
    throw new Error("dentistry citation leaked into blood-test query");
  }
  if (!rows.some((r) => /анализ|кров/i.test(r.title))) {
    throw new Error("expected blood-test citation");
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
