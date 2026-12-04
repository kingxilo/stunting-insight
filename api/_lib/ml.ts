import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

export interface ModelWeights {
  classes: string[];
  vocab: Record<string, number>;
  idf: number[];
  nb: {
    class_log_prior: number[];
    feature_log_prob: number[][];
  };
  svm: {
    coef: number[][];
    intercept: number[];
  };
}

export interface PredictBlock {
  label: string;
  scores: Record<string, number>;
  raw_scores?: Record<string, number>;
  confidence: number;
  score_type: string;
  is_calibrated: boolean;
}

export interface PredictResult {
  teks_asli: string;
  judul: string;
  teks_bersih: string;
  char_len: number;
  matched_tokens: number;
  agree: boolean;
  nb: PredictBlock;
  svm: PredictBlock;
}

let cachedWeights: ModelWeights | null = null;

export function resolveDataFile(filename: string): string {
  const candidates = [
    path.join(process.cwd(), "api", "_data", filename),
    path.join(__dirname, "..", "_data", filename),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error(`Berkas data runtime tidak ditemukan: ${filename}`);
}

export function loadModelWeights(): ModelWeights {
  if (cachedWeights) return cachedWeights;
  const gzPath = resolveDataFile("model_weights.json.gz");
  const raw = zlib.gunzipSync(fs.readFileSync(gzPath)).toString("utf-8");
  cachedWeights = JSON.parse(raw) as ModelWeights;
  return cachedWeights;
}

/** Pembersihan teks identik dengan `bersihkan_teks` di src/data_loader.py. */
export function bersihkanTeks(teks: string): string {
  return String(teks ?? "")
    .toLowerCase()
    .replace(/http\S+|www\.\S+/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function softmax(values: number[]): number[] {
  const maxVal = Math.max(...values);
  const exps = values.map((v) => Math.exp(v - maxVal));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((v) => v / sum);
}

function round4(val: number): number {
  return Math.round(val * 10000) / 10000;
}

/**
 * Membangun vektor sparse TF-IDF (unigram + bigram, sublinear_tf=True, norm="l2")
 * persis mengikuti TfidfVectorizer scikit-learn.
 */
export function vectorizeTfidf(cleanText: string, weights: ModelWeights): Map<number, number> {
  const tokens = cleanText.match(/[a-z0-9]{2,}/g) ?? [];
  const counts = new Map<number, number>();
  const vocab = weights.vocab;

  for (let i = 0; i < tokens.length; i++) {
    const uIdx = vocab[tokens[i]];
    if (uIdx !== undefined) {
      counts.set(uIdx, (counts.get(uIdx) ?? 0) + 1);
    }
    if (i + 1 < tokens.length) {
      const bi = `${tokens[i]} ${tokens[i + 1]}`;
      const bIdx = vocab[bi];
      if (bIdx !== undefined) {
        counts.set(bIdx, (counts.get(bIdx) ?? 0) + 1);
      }
    }
  }

  const vec = new Map<number, number>();
  let normSq = 0;
  for (const [idx, tf] of counts.entries()) {
    const val = (1 + Math.log(tf)) * weights.idf[idx];
    vec.set(idx, val);
    normSq += val * val;
  }

  if (normSq > 0) {
    const invNorm = 1 / Math.sqrt(normSq);
    for (const [idx, val] of vec.entries()) {
      vec.set(idx, val * invNorm);
    }
  }
  return vec;
}

/** Inferensi MultinomialNB + SVM Linear (OvO -> OvR) identik dengan src/models.py. */
export function predictText(teks: string, judul = ""): PredictResult {
  const weights = loadModelWeights();
  const classes = weights.classes;
  const nClasses = classes.length;

  const gabungan = judul.trim() ? `${judul.trim()} ${teks.trim()}` : teks.trim();
  const teksBersih = bersihkanTeks(gabungan);
  const vec = vectorizeTfidf(teksBersih, weights);

  // 1. Multinomial Naive Bayes (predict_proba)
  const jll = weights.nb.class_log_prior.map((prior, cIdx) => {
    let sum = prior;
    const row = weights.nb.feature_log_prob[cIdx];
    for (const [fIdx, val] of vec.entries()) {
      sum += val * row[fIdx];
    }
    return sum;
  });
  const nbProbs = softmax(jll);
  let nbBestIdx = 0;
  for (let i = 1; i < nClasses; i++) {
    if (nbProbs[i] > nbProbs[nbBestIdx]) nbBestIdx = i;
  }
  const nbLabel = classes[nbBestIdx];
  const nbScores: Record<string, number> = {};
  for (let i = 0; i < nClasses; i++) {
    nbScores[classes[i]] = round4(nbProbs[i]);
  }

  // 2. SVM Linear (OvO -> OvR decision_function identik scikit-learn)
  const votes = new Array<number>(nClasses).fill(0);
  const sumConf = new Array<number>(nClasses).fill(0);
  let pairIdx = 0;
  for (let i = 0; i < nClasses; i++) {
    for (let j = i + 1; j < nClasses; j++) {
      const coefRow = weights.svm.coef[pairIdx];
      let d = weights.svm.intercept[pairIdx];
      for (const [fIdx, val] of vec.entries()) {
        d += val * coefRow[fIdx];
      }
      if (d > 0) {
        votes[i] += 1;
      } else {
        votes[j] += 1;
      }
      sumConf[i] += d;
      sumConf[j] -= d;
      pairIdx += 1;
    }
  }

  const decOvr = new Array<number>(nClasses);
  for (let c = 0; c < nClasses; c++) {
    const transformed = sumConf[c] / (3 * (Math.abs(sumConf[c]) + 1));
    decOvr[c] = votes[c] + transformed;
  }

  let svmBestIdx = 0;
  for (let i = 1; i < nClasses; i++) {
    if (decOvr[i] > decOvr[svmBestIdx]) svmBestIdx = i;
  }
  const svmLabel = classes[svmBestIdx];
  const svmRel = softmax(decOvr);
  const svmScores: Record<string, number> = {};
  const svmRaw: Record<string, number> = {};
  for (let i = 0; i < nClasses; i++) {
    svmScores[classes[i]] = round4(svmRel[i]);
    svmRaw[classes[i]] = round4(decOvr[i]);
  }

  return {
    teks_asli: teks,
    judul,
    teks_bersih: teksBersih,
    char_len: teks.trim().length,
    matched_tokens: vec.size,
    agree: nbLabel === svmLabel,
    nb: {
      label: nbLabel,
      scores: nbScores,
      confidence: nbScores[nbLabel],
      score_type: "Probabilitas posterior (predict_proba)",
      is_calibrated: true,
    },
    svm: {
      label: svmLabel,
      scores: svmScores,
      raw_scores: svmRaw,
      confidence: svmScores[svmLabel],
      score_type: "Skor relatif (bukan probabilitas terkalibrasi)",
      is_calibrated: false,
    },
  };
}
