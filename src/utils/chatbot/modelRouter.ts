export interface FreeModelCandidate {
  id: string;
  provider: "google_free" | "openrouter_free" | "local_deterministic";
  tier: "free";
  purpose: "fast_faq" | "complex_rag" | "fallback_free" | "zero_cost_local";
}

/**
 * Free-first model routing policy:
 * Always routes to free-tier models first (no paid API tier).
 */
export function selectFreeModelChain(options: {
  isComplexQuery: boolean;
  isConfidentialDataQuery: boolean;
}): FreeModelCandidate[] {
  if (options.isComplexQuery || options.isConfidentialDataQuery) {
    return [
      { id: "gemini-3.8-flash", provider: "google_free", tier: "free", purpose: "complex_rag" },
      { id: "gemini-3.5-flash-lite", provider: "google_free", tier: "free", purpose: "fast_faq" },
      { id: "meta-llama/llama-3.3-70b-instruct:free", provider: "openrouter_free", tier: "free", purpose: "fallback_free" },
      { id: "siroi-rag-v2-local", provider: "local_deterministic", tier: "free", purpose: "zero_cost_local" },
    ];
  }

  return [
    { id: "gemini-3.5-flash-lite", provider: "google_free", tier: "free", purpose: "fast_faq" },
    { id: "gemini-3.8-flash", provider: "google_free", tier: "free", purpose: "complex_rag" },
    { id: "meta-llama/llama-3.3-70b-instruct:free", provider: "openrouter_free", tier: "free", purpose: "fallback_free" },
    { id: "siroi-rag-v2-local", provider: "local_deterministic", tier: "free", purpose: "zero_cost_local" },
  ];
}
