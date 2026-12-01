import PocketBase from "pocketbase";

/** The one shared connection to the site's data. */
export const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL?.trim() || "/");

export function errorText(e: unknown, fallback = "Something went wrong. Please try again."): string {
  const err = e as { response?: { message?: string; data?: Record<string, { message?: string }> }; message?: string };
  const first = err?.response?.data && Object.values(err.response.data)[0]?.message;
  const msg = first || err?.response?.message || "";
  if (!msg || /went wrong while processing/i.test(msg)) return fallback;
  return msg;
}
