export type Env = {
  DB: D1Database;
  AI?: Ai;
  VECTORIZE?: VectorizeIndex;
  APP_RELEASE: string;
  EMBED_MODEL: string;
};

export type Variables = {
  clientIp: string;
};
