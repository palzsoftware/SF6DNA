import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const js = ts.transpileModule(readFileSync(new URL("../src/lib/auth-error-message.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", js)(mod, mod.exports);
const { isWeakPasswordError, loginErrorMessage, signupErrorMessage } = mod.exports;

test("weak_password is recognised by code or error name", () => {
  assert.equal(isWeakPasswordError({ code: "weak_password" }), true);
  assert.equal(isWeakPasswordError({ name: "AuthWeakPasswordError" }), true);
  assert.equal(isWeakPasswordError({ code: "invalid_credentials" }), false);
  assert.equal(isWeakPasswordError(null), false);
});

test("sign-up explains a weak/leaked password instead of a generic failure", () => {
  assert.match(signupErrorMessage({ code: "weak_password" }), /流出/);
  assert.equal(signupErrorMessage({ code: "something_else" }), "アカウントを作成できませんでした。");
  assert.match(signupErrorMessage({ code: "over_email_send_rate_limit" }), /待って/);
});

test("login keeps the generic message for bad credentials (no account enumeration) and explains weak passwords", () => {
  assert.equal(loginErrorMessage({ code: "invalid_credentials" }), "ログインできませんでした。メールアドレスとパスワードを確認してください。");
  assert.match(loginErrorMessage({ code: "weak_password" }), /流出/);
});

test("messages never echo raw error text", () => {
  assert.doesNotMatch(signupErrorMessage({ code: "x", message: "SECRET_INTERNAL" }), /SECRET_INTERNAL/);
  assert.doesNotMatch(loginErrorMessage({ message: "SECRET_INTERNAL" }), /SECRET_INTERNAL/);
});
