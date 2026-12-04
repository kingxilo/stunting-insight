import type { VercelRequest, VercelResponse } from "@vercel/node";
import { loadModelWeights } from "./_lib/ml";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const weights = loadModelWeights();
    return res.status(200).json({
      status: "ok",
      app_name: "Stunting Insight",
      version: "2.1.0",
      artifacts_ready: weights.classes.length === 3,
      runtime: "vercel-node",
    });
  } catch (err) {
    return res.status(500).json({
      status: "error",
      detail: err instanceof Error ? err.message : "Artefak model gagal dimuat.",
    });
  }
}
