function computeCacheVector(text: string, dims = 64): number[] {
  const vec = new Array<number>(dims).fill(0);
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return vec;

  const words = cleaned.split(" ").filter((w) => w.length >= 2);
  for (const word of words) {
    let h = 2166136261;
    for (let i = 0; i < word.length; i++) {
      h ^= word.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    vec[Math.abs(h) % dims] += 2.0;
    if (word.length >= 4) {
      for (let i = 0; i <= word.length - 3; i++) {
        const tri = word.slice(i, i + 3);
        let th = 5381;
        for (let j = 0; j < tri.length; j++) th = ((th << 5) + th) ^ tri.charCodeAt(j);
        vec[Math.abs(th) % dims] += 0.6;
      }
    }
  }
  let norm = 0;
  for (let i = 0; i < dims; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) for (let i = 0; i < dims; i++) vec[i] /= norm;
  return vec;
}

function vectorCosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

export interface CachedChatbotEntry<T> {
  roleScope: string;
  branchScope: string;
  queryText: string;
  embedding: number[];
  payload: T;
  modelUsed: string;
  createdAt: number;
  expiresAt: number;
  hitCount: number;
}

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_THRESHOLD = 0.92;
const MAX_CACHE_SIZE = 120;

/**
 * RBAC-Isolated Semantic Cache (strictly for Chatbot V2 Manual Q&A).
 * Partitioned by (roleScope, branchScope) so one role/branch can NEVER receive another's cached reply.
 */
export class ChatbotSemanticCache<T> {
  private entries: CachedChatbotEntry<T>[] = [];

  lookup(
    query: string,
    roleScope: string,
    branchScope: string,
    threshold = DEFAULT_THRESHOLD,
  ): { payload: T; modelUsed: string; similarity: number } | null {
    const now = Date.now();
    this.entries = this.entries.filter((e) => e.expiresAt > now);

    const qVec = computeCacheVector(query);
    let best: { entry: CachedChatbotEntry<T>; sim: number } | null = null;

    for (const entry of this.entries) {
      if (entry.roleScope !== roleScope || entry.branchScope !== branchScope) continue;
      const sim = vectorCosine(qVec, entry.embedding);
      if (sim >= threshold && (!best || sim > best.sim)) {
        best = { entry, sim };
      }
    }

    if (!best) return null;
    best.entry.hitCount += 1;
    return {
      payload: best.entry.payload,
      modelUsed: best.entry.modelUsed,
      similarity: Number(best.sim.toFixed(4)),
    };
  }

  store(
    query: string,
    roleScope: string,
    branchScope: string,
    payload: T,
    modelUsed: string,
    ttlMs = DEFAULT_TTL_MS,
  ): void {
    const now = Date.now();
    this.entries.push({
      roleScope,
      branchScope,
      queryText: query,
      embedding: computeCacheVector(query),
      payload,
      modelUsed,
      createdAt: now,
      expiresAt: now + ttlMs,
      hitCount: 0,
    });
    if (this.entries.length > MAX_CACHE_SIZE) {
      this.entries.shift();
    }
  }

  clear(): void {
    this.entries = [];
  }

  size(): number {
    return this.entries.length;
  }
}
