/** Maps a Supabase Auth error to a Japanese message without exposing internals. Pure; no network. */
export type AuthErrorLike = { code?: string | null; message?: string | null; name?: string | null } | null | undefined;

const WEAK = "このパスワードは推測されやすい、または過去に流出した可能性があるため使えません。長さを増やすか、他のサービスで使っていないものに変えてください。";

export function isWeakPasswordError(error: AuthErrorLike): boolean {
  if (!error) return false;
  return error.code === "weak_password" || error.name === "AuthWeakPasswordError";
}

export function loginErrorMessage(error: AuthErrorLike): string {
  if (isWeakPasswordError(error)) return `${WEAK}（パスワードを変更するまでログインできない場合があります）`;
  return "ログインできませんでした。メールアドレスとパスワードを確認してください。";
}

export function signupErrorMessage(error: AuthErrorLike): string {
  if (isWeakPasswordError(error)) return WEAK;
  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") return "短時間に操作が集中しています。しばらく待ってからもう一度お試しください。";
  return "アカウントを作成できませんでした。";
}
