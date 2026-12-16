/**
 * Transient retry helper for Google Gemini API calls.
 *
 * Retries ONLY on temporary capacity/rate errors (HTTP 503 UNAVAILABLE, 429 RESOURCE_EXHAUSTED)
 * using the EXACT SAME model selected by the researcher (never silently substituting models,
 * preserving scientific reproducibility).
 */

export function isTransientGeminiError(err: any): boolean {
  const status = err?.status ?? err?.code ?? err?.error?.code;
  const msg = String(err?.message || err?.error?.message || '').toLowerCase();
  return (
    status === 503 ||
    status === 429 ||
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('resource_exhausted')
  );
}

export async function withGeminiRetry<T>(
  fn: () => Promise<T>,
  options?: { maxAttempts?: number; delaysMs?: number[]; label?: string }
): Promise<T> {
  const maxAttempts = options?.maxAttempts ?? 4;
  const delaysMs = options?.delaysMs ?? [1500, 3000, 5000];
  let lastError: any;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      if (attempt < maxAttempts && isTransientGeminiError(err)) {
        const waitMs = delaysMs[attempt - 1] ?? delaysMs[delaysMs.length - 1] ?? 3000;
        console.warn(
          `[Gemini Retry] ${options?.label || 'call'} falhou com erro transitório (tentativa ${attempt}/${maxAttempts}). Aguardando ${waitMs}ms...`
        );
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}
