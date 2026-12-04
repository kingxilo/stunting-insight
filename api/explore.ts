import type { VercelRequest, VercelResponse } from "@vercel/node";
import { computeExplore, parseOptionalInt, parseQueryList } from "./_lib/data";

export default function handler(req: VercelRequest, res: VercelResponse) {
  const labels = parseQueryList(req.query.labels);
  const sources = parseQueryList(req.query.sources);
  const minLen = parseOptionalInt(req.query.min_len);
  const maxLen = parseOptionalInt(req.query.max_len);
  const qRaw = req.query.q;
  const q = Array.isArray(qRaw) ? qRaw[0] : qRaw;

  const topNRaw = parseOptionalInt(req.query.top_n) ?? 15;
  const topN = Math.max(5, Math.min(30, topNRaw));

  const modeRaw = Array.isArray(req.query.ngram_mode) ? req.query.ngram_mode[0] : req.query.ngram_mode;
  const ngramMode: "both" | "unigram" | "bigram" =
    modeRaw === "unigram" || modeRaw === "bigram" ? modeRaw : "both";

  const data = computeExplore({ labels, sources, minLen, maxLen, q }, topN, ngramMode);
  res.setHeader("Cache-Control", "public, s-maxage=120, stale-while-revalidate=600");
  return res.status(200).json(data);
}
