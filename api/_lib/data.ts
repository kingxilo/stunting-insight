import fs from "node:fs";
import zlib from "node:zlib";
import { resolveDataFile } from "./ml";

export interface DatasetRow {
  row_id: number;
  judul: string;
  sumber: string;
  lembaga: string;
  label: string;
  panjang_teks: number;
  jumlah_kata: number;
  teks: string;
  teks_bersih: string;
  link: string;
}

export const LABEL_ORDER = ["beresiko stunting", "sehat", "stunting"] as const;
export const LABEL_DISPLAY: Record<string, string> = {
  "beresiko stunting": "Beresiko Stunting",
  sehat: "Sehat",
  stunting: "Stunting",
};

const STOPWORDS = new Set([
  // Stopword Indonesia umum
  "dan", "yang", "di", "ke", "dari", "pada", "untuk", "dengan", "ini", "itu", "atau",
  "dalam", "tidak", "adalah", "akan", "juga", "oleh", "sebagai", "dapat", "lebih",
  "saat", "karena", "serta", "ada", "bisa", "telah", "agar", "secara", "bagi", "bahwa",
  "tersebut", "harus", "melalui", "antara", "namun", "seperti", "sangat", "masih",
  "sudah", "belum", "hingga", "sampai", "setiap", "sehingga", "bahkan", "para", "lain",
  "atau", "jika", "bila", "hanya", "menjadi", "melakukan", "memiliki", "merupakan",
  // Stopword Inggris umum
  "the", "and", "for", "that", "with", "this", "from", "are", "was", "were", "have",
  "has", "had", "not", "but", "they", "their", "them", "its", "into", "more", "than",
  "can", "will", "about", "also", "been", "being", "such", "other", "all", "any",
  "who", "which", "when", "where", "while", "how", "our", "your", "you", "one", "two",
]);

let cachedDataset: DatasetRow[] | null = null;
let cachedOverview: Record<string, unknown> | null = null;
let cachedMetrics: Record<string, unknown> | null = null;

export function loadDataset(): DatasetRow[] {
  if (cachedDataset) return cachedDataset;
  const gzPath = resolveDataFile("dataset.json.gz");
  const raw = zlib.gunzipSync(fs.readFileSync(gzPath)).toString("utf-8");
  cachedDataset = JSON.parse(raw) as DatasetRow[];
  return cachedDataset;
}

export function loadOverview(): Record<string, unknown> {
  if (cachedOverview) return cachedOverview;
  const p = resolveDataFile("overview.json");
  cachedOverview = JSON.parse(fs.readFileSync(p, "utf-8")) as Record<string, unknown>;
  return cachedOverview;
}

export function loadMetrics(): Record<string, unknown> {
  if (cachedMetrics) return cachedMetrics;
  const p = resolveDataFile("metrics.json");
  cachedMetrics = JSON.parse(fs.readFileSync(p, "utf-8")) as Record<string, unknown>;
  return cachedMetrics;
}

export interface ExploreFilters {
  labels?: string[];
  sources?: string[];
  minLen?: number;
  maxLen?: number;
  q?: string;
}

export function parseQueryList(val: string | string[] | undefined): string[] | undefined {
  if (val === undefined) return undefined;
  const arr = Array.isArray(val) ? val : [val];
  const cleaned = arr.map((v) => v.trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function parseOptionalInt(val: string | string[] | undefined): number | undefined {
  if (val === undefined) return undefined;
  const first = Array.isArray(val) ? val[0] : val;
  if (!first || !first.trim()) return undefined;
  const n = Number.parseInt(first, 10);
  return Number.isFinite(n) ? n : undefined;
}

export function filterRows(filters: ExploreFilters): DatasetRow[] {
  const rows = loadDataset();
  const labelSet = filters.labels?.length
    ? new Set(filters.labels.map((l) => l.trim().toLowerCase()).filter(Boolean))
    : null;
  const sourceSet = filters.sources?.length
    ? new Set(filters.sources.map((s) => s.trim().toLowerCase()).filter(Boolean))
    : null;
  const kw = filters.q?.trim().toLowerCase() || "";

  return rows.filter((r) => {
    if (labelSet && !labelSet.has(r.label)) return false;
    if (sourceSet && !sourceSet.has(r.sumber.toLowerCase())) return false;
    if (filters.minLen !== undefined && r.panjang_teks < filters.minLen) return false;
    if (filters.maxLen !== undefined && r.panjang_teks > filters.maxLen) return false;
    if (kw) {
      const hit =
        r.judul.toLowerCase().includes(kw) ||
        r.teks.toLowerCase().includes(kw) ||
        r.sumber.toLowerCase().includes(kw);
      if (!hit) return false;
    }
    return true;
  });
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeTopNgrams(
  texts: string[],
  topN = 15,
  ngramMode: "both" | "unigram" | "bigram" = "both"
): Array<{ term: string; count: number }> {
  if (texts.length === 0) return [];
  const freq = new Map<string, number>();

  for (const text of texts) {
    const tokens = (text.match(/[a-z0-9]{2,}/g) ?? []).filter((t) => !STOPWORDS.has(t));
    if (ngramMode === "both" || ngramMode === "unigram") {
      for (const t of tokens) {
        if (t.length > 2) {
          freq.set(t, (freq.get(t) ?? 0) + 1);
        }
      }
    }
    if (ngramMode === "both" || ngramMode === "bigram") {
      for (let i = 0; i + 1 < tokens.length; i++) {
        const bi = `${tokens[i]} ${tokens[i + 1]}`;
        freq.set(bi, (freq.get(bi) ?? 0) + 1);
      }
    }
  }

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([term, count]) => ({ term, count }));
}

export function computeExplore(
  filters: ExploreFilters,
  topN = 15,
  ngramMode: "both" | "unigram" | "bigram" = "both"
) {
  const all = loadDataset();
  const filtered = filterRows(filters);
  const total = filtered.length;

  if (total === 0) {
    return {
      total_all: all.length,
      total_filtered: 0,
      unique_articles: 0,
      avg_chars: 0,
      avg_words: 0,
      label_distribution: [],
      length_stats: [],
      heatmap: [],
      top_articles: [],
      ngrams_by_label: Object.fromEntries(LABEL_ORDER.map((c) => [c, []])),
    };
  }

  const labelCounts: Record<string, number> = {};
  const uniqueLinks = new Set<string>();
  let sumChars = 0;
  let sumWords = 0;

  const lengthsByLabel: Record<string, number[]> = {
    "beresiko stunting": [],
    sehat: [],
    stunting: [],
  };
  const textsByLabel: Record<string, string[]> = {
    "beresiko stunting": [],
    sehat: [],
    stunting: [],
  };
  const heatmapMap = new Map<
    string,
    { sumber: string; beresiko_stunting: number; sehat: number; stunting: number; total: number }
  >();
  const articleMap = new Map<string, { judul: string; sumber: string; link: string; potongan: number }>();

  for (const r of filtered) {
    labelCounts[r.label] = (labelCounts[r.label] ?? 0) + 1;
    uniqueLinks.add(r.link);
    sumChars += r.panjang_teks;
    sumWords += r.jumlah_kata;

    if (lengthsByLabel[r.label]) {
      lengthsByLabel[r.label].push(r.panjang_teks);
      textsByLabel[r.label].push(r.teks_bersih);
    }

    let hm = heatmapMap.get(r.sumber);
    if (!hm) {
      hm = { sumber: r.sumber, beresiko_stunting: 0, sehat: 0, stunting: 0, total: 0 };
      heatmapMap.set(r.sumber, hm);
    }
    if (r.label === "beresiko stunting") hm.beresiko_stunting += 1;
    else if (r.label === "sehat") hm.sehat += 1;
    else if (r.label === "stunting") hm.stunting += 1;
    hm.total += 1;

    const artKey = `${r.judul}|||${r.sumber}|||${r.link}`;
    const art = articleMap.get(artKey);
    if (art) {
      art.potongan += 1;
    } else {
      articleMap.set(artKey, { judul: r.judul, sumber: r.sumber, link: r.link, potongan: 1 });
    }
  }

  const labelDistribution = LABEL_ORDER.map((cls) => {
    const cnt = labelCounts[cls] ?? 0;
    return {
      label: cls,
      display: LABEL_DISPLAY[cls] ?? cls,
      count: cnt,
      pct: Math.round((cnt / total) * 1000) / 10,
    };
  });

  const lengthStats = LABEL_ORDER.map((cls) => {
    const arr = lengthsByLabel[cls];
    if (!arr || arr.length === 0) return null;
    arr.sort((a, b) => a - b);
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    return {
      label: cls,
      display: LABEL_DISPLAY[cls] ?? cls,
      count: arr.length,
      min: arr[0],
      q1: Math.round(quantile(arr, 0.25) * 10) / 10,
      median: Math.round(quantile(arr, 0.5) * 10) / 10,
      mean: Math.round(mean * 10) / 10,
      q3: Math.round(quantile(arr, 0.75) * 10) / 10,
      max: arr[arr.length - 1],
    };
  }).filter(Boolean);

  const heatmap = Array.from(heatmapMap.values()).sort((a, b) => b.total - a.total);
  const topArticles = Array.from(articleMap.values())
    .sort((a, b) => b.potongan - a.potongan)
    .slice(0, 15);

  const ngramsByLabel: Record<string, Array<{ term: string; count: number }>> = {};
  for (const cls of LABEL_ORDER) {
    ngramsByLabel[cls] = computeTopNgrams(textsByLabel[cls] ?? [], topN, ngramMode);
  }

  return {
    total_all: all.length,
    total_filtered: total,
    unique_articles: uniqueLinks.size,
    avg_chars: Math.round((sumChars / total) * 10) / 10,
    avg_words: Math.round((sumWords / total) * 10) / 10,
    label_distribution: labelDistribution,
    length_stats: lengthStats,
    heatmap,
    top_articles: topArticles,
    ngrams_by_label: ngramsByLabel,
  };
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildExploreCsv(rows: DatasetRow[]): Buffer {
  const lines = ["judul,sumber,label,panjang_teks,teks,link"];
  for (const r of rows) {
    lines.push(
      [
        escapeCsvCell(r.judul),
        escapeCsvCell(r.sumber),
        escapeCsvCell(r.label),
        escapeCsvCell(r.panjang_teks),
        escapeCsvCell(r.teks),
        escapeCsvCell(r.link),
      ].join(",")
    );
  }
  return Buffer.from("\ufeff" + lines.join("\n"), "utf-8");
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Menghasilkan Word Cloud vektor SVG (900x440) bebas tabrakan untuk Vercel Serverless. */
export function generateWordCloudSvg(rows: DatasetRow[], label: string): string {
  const width = 900;
  const height = 440;
  const normLabel = label.trim().toLowerCase();
  const sub = rows.filter((r) => r.label === normLabel);
  const topWords = computeTopNgrams(
    sub.map((r) => r.teks_bersih),
    64,
    "unigram"
  );

  if (topWords.length === 0) {
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
      `<rect width="${width}" height="${height}" fill="#FFFFFF" rx="12"/>`,
      `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" fill="#525E57" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="18" font-weight="600">Tidak ada data untuk kelas ini pada filter aktif</text>`,
      `</svg>`,
    ].join("");
  }

  const palettes: Record<string, string[]> = {
    sehat: ["#0F3D22", "#14532D", "#1F6B3B", "#2E9E5B", "#166534", "#3F7D58"],
    "beresiko stunting": ["#78350F", "#92400E", "#B45309", "#D97706", "#A16207", "#CA8A04"],
    stunting: ["#7F1D1D", "#991B1B", "#B91C1C", "#DC2626", "#9F1239", "#C2410C"],
  };
  const colors = palettes[normLabel] ?? palettes.sehat;

  const maxCount = topWords[0].count;
  const minCount = topWords[topWords.length - 1].count;
  const spread = Math.max(1, maxCount - minCount);

  const placed: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  const elements: string[] = [];
  const cx = width / 2;
  const cy = height / 2;

  for (let i = 0; i < topWords.length; i++) {
    const { term, count } = topWords[i];
    const ratio = (count - minCount) / spread;
    const fontSize = Math.round(14 + Math.pow(ratio, 0.72) * 44);
    const estW = Math.max(24, term.length * fontSize * 0.59) + 10;
    const estH = fontSize * 1.08 + 6;

    let hitX = 0;
    let hitY = 0;
    let found = false;

    for (let step = 0; step < 520; step++) {
      const angle = step * 0.34 + i * 0.7;
      const rx = 5.2 * Math.sqrt(step) * 1.48;
      const ry = 5.2 * Math.sqrt(step) * 0.78;
      const x = cx + rx * Math.cos(angle);
      const y = cy + ry * Math.sin(angle);

      const x1 = x - estW / 2;
      const y1 = y - estH / 2;
      const x2 = x + estW / 2;
      const y2 = y + estH / 2;

      if (x1 < 18 || x2 > width - 18 || y1 < 18 || y2 > height - 18) continue;

      let overlaps = false;
      for (const box of placed) {
        if (!(x2 < box.x1 || x1 > box.x2 || y2 < box.y1 || y1 > box.y2)) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) {
        placed.push({ x1, y1, x2, y2 });
        hitX = x;
        hitY = y;
        found = true;
        break;
      }
    }

    if (found) {
      const color = colors[i % colors.length];
      const weight = fontSize >= 32 ? 800 : fontSize >= 22 ? 700 : 600;
      elements.push(
        `<text x="${hitX.toFixed(1)}" y="${hitY.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="${color}" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="${fontSize}" font-weight="${weight}">${escapeXml(term)}</text>`
      );
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `<rect width="${width}" height="${height}" fill="#FFFFFF"/>`,
    ...elements,
    `</svg>`,
  ].join("");
}
