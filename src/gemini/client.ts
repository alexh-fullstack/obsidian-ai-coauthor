const BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

interface GeminiRequest {
  contents: { role: string; parts: { text: string }[] }[];
  generationConfig: { temperature: number; maxOutputTokens: number };
}

export interface GeminiError {
  code: number;
  message: string;
  status: string;
}

export class GeminiAPIError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly geminiError?: GeminiError
  ) {
    super(message);
    this.name = "GeminiAPIError";
  }
}

function buildRequest(prompt: string, maxOutputTokens: number): GeminiRequest {
  return {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.85, maxOutputTokens },
  };
}

async function throwApiError(res: Response): Promise<never> {
  const body = await res.json().catch(() => ({}));
  throw new GeminiAPIError(body?.error?.message ?? `HTTP ${res.status}`, res.status, body?.error);
}

export async function generateText(
  apiKey: string,
  model: string,
  prompt: string,
  maxOutputTokens = 8192
): Promise<string> {
  const res = await fetch(
    `${BASE_URL}/${encodeURIComponent(model)}:generateContent?key=${apiKey}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(buildRequest(prompt, maxOutputTokens)) }
  );
  if (!res.ok) await throwApiError(res);

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!text) {
    if (data?.candidates?.[0]?.finishReason === "SAFETY")
      throw new GeminiAPIError("Response blocked by safety filters.", 200);
    throw new GeminiAPIError("Empty response from Gemini.", 200);
  }
  return text;
}

export async function generateTextStream(
  apiKey: string,
  model: string,
  prompt: string,
  onChunk: (delta: string, accumulated: string) => void,
  signal?: AbortSignal,
  maxOutputTokens = 8192,
  onConnect?: () => void
): Promise<string> {
  const res = await fetch(
    `${BASE_URL}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${apiKey}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(buildRequest(prompt, maxOutputTokens)), signal }
  );
  if (!res.ok) await throwApiError(res);
  onConnect?.();

  const reader = res.body?.getReader();
  if (!reader) throw new GeminiAPIError("No response body.", 200);

  const decoder = new TextDecoder();
  let accumulated = "";
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const jsonStr = line.slice(6).trim();
      if (jsonStr === "[DONE]") break;
      try {
        const chunk = JSON.parse(jsonStr);
        const delta = chunk?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        if (delta) { accumulated += delta; onChunk(delta, accumulated); }
        if (chunk?.candidates?.[0]?.finishReason === "SAFETY")
          throw new GeminiAPIError("Response blocked by safety filters.", 200);
      } catch (e) {
        if (e instanceof GeminiAPIError) throw e;
      }
    }
  }

  if (!accumulated) throw new GeminiAPIError("Empty response from Gemini.", 200);
  return accumulated;
}
