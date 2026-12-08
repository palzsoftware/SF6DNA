import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, existsSync } from "node:fs";

const root = new URL("../../", import.meta.url);

test(".gitattributes pins supabase migrations to LF", () => {
  const f = new URL(".gitattributes", root);
  assert.ok(existsSync(f), ".gitattributes must exist at the repository root");
  assert.match(readFileSync(f, "utf8"), /^supabase\/migrations\/\*\.sql\s+text\s+eol=lf\s*$/m);
});

test("the FOR UPDATE removal migration is LF-only and its pattern needs LF", () => {
  const dir = new URL("supabase/migrations/", root);
  const fix = readdirSync(dir).find((n) => n.endsWith("_fix_diagnosis_save_idempotent_retry_acl.sql"));
  assert.ok(fix, "fix migration present");
  const body = readFileSync(new URL(fix, dir), "utf8").replace(/\r\n/g, "\n");
  assert.ok(body.includes("E'    FOR UPDATE;\\n'"), "migration still relies on LF-terminated text replacement");
});
