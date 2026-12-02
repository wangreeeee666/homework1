import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function freshDatabase() {
  const dir = mkdtempSync(join(tmpdir(), "campus-tests-"));
  const path = join(dir, "test.db");
  const sqlite = new DatabaseSync(path);
  try {
    sqlite.exec(
      readFileSync(
        new URL(
          "../prisma/migrations/202612020001_init/migration.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  } finally {
    sqlite.close();
  }
  return {
    url: "file:" + path.replaceAll("\\", "/"),
    cleanup: () => rmSync(dir, { recursive: true, force: true, maxRetries: 4 }),
  };
}
