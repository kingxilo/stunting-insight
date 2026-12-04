import type { VercelRequest, VercelResponse } from "@vercel/node";
import { filterRows, generateWordCloudSvg, parseOptionalInt, parseQueryList } from "../_lib/data";

export default function handler(req: VercelRequest, res: VercelResponse) {
  const labelRaw = req.query.label;
  const label = (Array.isArray(labelRaw) ? labelRaw[0] : labelRaw)?.trim() || "sehat";

  const labels = parseQueryList(req.query.labels);
  const sources = parseQueryList(req.query.sources);
  const minLen = parseOptionalInt(req.query.min_len);
  const maxLen = parseOptionalInt(req.query.max_len);
  const qRaw = req.query.q;
  const q = Array.isArray(qRaw) ? qRaw[0] : qRaw;

  const filtered = filterRows({ labels, sources, minLen, maxLen, q });
  const svg = generateWordCloudSvg(filtered, label);

  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).send(svg);
}
