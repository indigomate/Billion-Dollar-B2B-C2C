import fs from "fs";
import postgres from "postgres";

const uri = process.env.DATABASE_URL;
if (!uri) {
  console.error("DATABASE_URL required");
  process.exit(1);
}

const sql = postgres(uri, { max: 1, prepare: false });
const { statements } = JSON.parse(fs.readFileSync("scripts/firestore-to-neon-stmts.json", "utf8"));

try {
  for (let i = 0; i < statements.length; i++) {
    await sql.unsafe(statements[i]);
    console.log(`[ok] ${i + 1}/${statements.length}`);
  }
} finally {
  await sql.end();
}
