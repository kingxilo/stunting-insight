import type { VercelRequest, VercelResponse } from "@vercel/node";
import { predictText } from "./_lib/ml";

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ detail: "Metode tidak diizinkan." });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body ?? {});
  const teks = typeof body.teks === "string" ? body.teks.trim() : "";
  const judul = typeof body.judul === "string" ? body.judul.trim().slice(0, 250) : "";

  if (!teks) {
    return res.status(400).json({ detail: "Teks tidak boleh kosong." });
  }
  if (teks.length > 3000) {
    return res.status(400).json({ detail: "Panjang teks maksimal 3.000 karakter." });
  }

  const result = predictText(teks, judul);
  return res.status(200).json(result);
}
