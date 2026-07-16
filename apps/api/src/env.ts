export type Env = {
  DB: D1Database;
  AI?: Ai;
  VECTORIZE?: VectorizeIndex;
  APP_RELEASE: string;
  EMBED_MODEL: string;
  /** Shared POC API key — wrangler secret put API_KEY (not in git). */
  API_KEY?: string;
};

export type Variables = {
  clientIp: string;
};
