import type { VercelRequest, VercelResponse } from "@vercel/node";
import { streamChatToCallback, type ChatMessageInput } from "../_lib/ragChat";

const MAX_INPUT_CHARS = 2000;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ detail: "Metode tidak diizinkan." });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body ?? {});
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  if (rawMessages.length === 0) {
    return res.status(400).json({ detail: "Pesan tidak boleh kosong." });
  }

  const messages: ChatMessageInput[] = rawMessages.slice(-10).map((m: Record<string, unknown>) => ({
    role: typeof m.role === "string" ? m.role : "user",
    content: typeof m.content === "string" ? m.content.slice(0, MAX_INPUT_CHARS) : "",
  }));

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.status(200);

  const { sources } = await streamChatToCallback(messages, (chunk) => {
    res.write(`data: ${JSON.stringify({ type: "token", text: chunk })}\n\n`);
  });

  // Hanya kirim field publik `sources` (tanpa informasi internal atau status API key).
  res.write(`data: ${JSON.stringify({ type: "done", meta: { sources } })}\n\n`);
  res.end();
}
