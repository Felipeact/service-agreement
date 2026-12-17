/** The one-time code Supabase puts in the sign-in email: 6 digits by default, up to 10 when the project is set so. */
const SIGN_IN_CODE = /^\d{6,10}$/;

/** The code as typed or pasted, without the spaces and dashes a mail app or a person may add. */
export function normalizeSignInCode(input: string): string {
  return input.replace(/[\s-]/g, "");
}

/** True when the typed text, once normalized, can be a sign-in code. */
export function isSignInCode(input: string): boolean {
  return SIGN_IN_CODE.test(normalizeSignInCode(input));
}
