import type { VercelRequest, VercelResponse } from "@vercel/node";
import { buildExploreCsv, filterRows, parseOptionalInt, parseQueryList } from "../_lib/data";

export default function handler(req: VercelRequest, res: VercelResponse) {
  const labels = parseQueryList(req.query.labels);
  const sources = parseQueryList(req.query.sources);
  const minLen = parseOptionalInt(req.query.min_len);
  const maxLen = parseOptionalInt(req.query.max_len);
  const qRaw = req.query.q;
  const q = Array.isArray(qRaw) ? qRaw[0] : qRaw;

  const filtered = filterRows({ labels, sources, minLen, maxLen, q });
  const csvBuf = buildExploreCsv(filtered);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="dataset_stunting_terfilter.csv"');
  return res.status(200).send(csvBuf);
}
