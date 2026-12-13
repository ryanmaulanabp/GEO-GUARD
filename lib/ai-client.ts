// lib/ai-client.ts
import "server-only";

export interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiCompletionResult {
  reply: string;
  model: string;
  provider: string;
}

export async function generateAiCompletion(
  messages: AiChatMessage[],
): Promise<AiCompletionResult> {
  const baseUrl = (
    process.env.AI_BASE_URL || "https://openrouter.ai/api/v1"
  ).replace(/\/+$/, "");
  const apiKey = process.env.AI_API_KEY?.trim();
  const primaryModel =
    process.env.AI_MODEL?.trim() || "meta/muse-ember-1.1:free";

  if (!apiKey) {
    throw new Error("AI_API_KEY belum diatur di environment server.");
  }

  const isOpenRouter = baseUrl.includes("openrouter.ai");
  const fallbackModels = (process.env.AI_FALLBACK_MODELS || "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);

  const candidateModels = isOpenRouter
    ? [primaryModel, ...fallbackModels.filter((m) => m !== primaryModel)]
    : [primaryModel];

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };

  if (isOpenRouter) {
    headers["HTTP-Referer"] =
      process.env.AI_SITE_URL || "http://localhost:3000";
    headers["X-Title"] = process.env.AI_APP_NAME || "GeoGuard";
  }

  let lastError = "Gagal mendapatkan respons dari layanan AI.";

  for (const model of candidateModels) {
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.2,
          max_tokens: 650,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(25000),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        lastError = `AI upstream ${res.status} (${model}): ${errBody.slice(0, 220)}`;
        if (res.status === 429 || res.status >= 500 || res.status === 404) {
          continue;
        }
        throw new Error(lastError);
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        model?: string;
      };

      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) {
        lastError = `Respons kosong dari model ${model}.`;
        continue;
      }

      return {
        reply: content,
        model: data.model || model,
        provider: isOpenRouter ? "OpenRouter" : "OpenAI-Compatible/Ollama",
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  throw new Error(lastError);
}