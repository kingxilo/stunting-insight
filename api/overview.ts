import type { VercelRequest, VercelResponse } from "@vercel/node";
import { loadOverview } from "./_lib/data";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  return res.status(200).json(loadOverview());
}
