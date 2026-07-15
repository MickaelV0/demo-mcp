/** URL-safe id (time + random). */
export function newId(prefix = ""): string {
  const t = Date.now().toString(36);
  const r = crypto.getRandomValues(new Uint8Array(6));
  const s = [...r].map((b) => b.toString(36).padStart(2, "0")).join("").slice(0, 8);
  return prefix ? `${prefix}_${t}${s}` : `${t}${s}`;
}

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
