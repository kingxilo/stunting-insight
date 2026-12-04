export interface SampleText {
  nama: string;
  judul: string;
  teks: string;
}

export interface OpenSourceImage {
  key: string;
  url: string;
  width: number;
  height: number;
  judul: string;
  deskripsi: string;
  alt: string;
  penulis: string;
  lisensi: string;
  sumber_url: string;
}

export interface PerClassMetrics {
  precision: number;
  recall: number;
  f1_score: number;
  support: number;
}

export interface ModelEvalMetrics {
  accuracy: number;
  precision_macro: number;
  recall_macro: number;
  f1_macro: number;
  f1_weighted: number;
  train_time_sec: number;
  pred_time_sec: number;
  confusion_matrix: number[][];
  per_class: Record<string, PerClassMetrics>;
  macro_avg: PerClassMetrics;
  weighted_avg: PerClassMetrics;
}

export interface OverviewResponse {
  app: {
    name: string;
    version: string;
    tagline: string;
    project_full_title: string;
    disclaimer: string;
  };
  dataset_summary: {
    total_rows: number;
    unique_articles: number;
    unique_sources: number;
    unique_institutions: number;
    num_classes: number;
    avg_text_len: number;
    median_text_len: number;
    avg_word_count: number;
    label_counts: Record<string, number>;
    label_pct: Record<string, number>;
    source_counts: Record<string, number>;
    institution_counts: Record<string, number>;
    top_articles: Array<{
      judul: string;
      link: string;
      sumber: string;
      lembaga: string;
      jumlah_potongan: number;
      label_dominan: string;
      rata_panjang: number;
    }>;
  };
  length_bounds: { min: number; max: number };
  sources: string[];
  models: {
    naive_bayes: { name: string; short_name: string; metrics_80_20: ModelEvalMetrics };
    svm_linear: { name: string; short_name: string; metrics_80_20: ModelEvalMetrics };
  };
  cross_validation: {
    n_splits: number;
    naive_bayes: {
      accuracy_folds: number[];
      accuracy_mean: number;
      accuracy_std: number;
      f1_macro_folds: number[];
      f1_macro_mean: number;
      f1_macro_std: number;
    };
    svm_linear: {
      accuracy_folds: number[];
      accuracy_mean: number;
      accuracy_std: number;
      f1_macro_folds: number[];
      f1_macro_mean: number;
      f1_macro_std: number;
    };
  };
  group_split: {
    holdout_svm_f1: number;
    holdout_nb_f1: number;
  };
  summary: {
    best_model_key: string;
    best_model_name: string;
    f1_macro_diff: number;
    cv_f1_macro_diff: number;
    hardest_class_best_model: string;
    lowest_recall_class_nb: string;
    total_errors_svm: number;
    total_errors_nb: number;
    total_test_rows: number;
  };
  samples: SampleText[];
  hero_image?: OpenSourceImage | null;
  images: OpenSourceImage[];
}

export interface PredictBlock {
  label: string;
  scores: Record<string, number>;
  confidence: number;
  score_type: string;
  is_calibrated: boolean;
}

export interface PredictResponse {
  teks_asli: string;
  judul: string;
  teks_bersih: string;
  char_len: number;
  matched_tokens?: number;
  agree: boolean;
  nb: PredictBlock;
  svm: PredictBlock;
}

export interface BatchPredictResponse {
  total_rows: number;
  agree_rate: number;
  dominant_svm: string;
  dominant_svm_display: string;
  preview: Array<Record<string, unknown>>;
  csv_text: string;
}

export interface ExploreResponse {
  total_all: number;
  total_filtered: number;
  unique_articles: number;
  avg_chars: number;
  avg_words: number;
  label_distribution: Array<{ label: string; display: string; count: number; pct: number }>;
  length_stats: Array<{
    label: string;
    display: string;
    count: number;
    min: number;
    q1: number;
    median: number;
    mean: number;
    q3: number;
    max: number;
  }>;
  heatmap: Array<{
    sumber: string;
    beresiko_stunting: number;
    sehat: number;
    stunting: number;
    total: number;
  }>;
  top_articles: Array<{ judul: string; sumber: string; link: string; potongan: number }>;
  ngrams_by_label: Record<string, Array<{ term: string; count: number }>>;
}

export interface ModelFullResponse {
  classes: string[];
  dataset_summary: OverviewResponse["dataset_summary"];
  models: OverviewResponse["models"];
  cross_validation: OverviewResponse["cross_validation"];
  split_scenarios: Array<{
    split: string;
    train_size: number;
    test_size: number;
    algoritma: string;
    accuracy: number;
    precision_macro: number;
    recall_macro: number;
    f1_macro: number;
    f1_weighted: number;
    train_time_sec: number;
  }>;
  group_split: {
    train_rows: number;
    test_rows: number;
    train_articles: number;
    test_articles: number;
    holdout: { naive_bayes: ModelEvalMetrics; svm_linear: ModelEvalMetrics };
    cv_5fold: {
      naive_bayes: { accuracy_mean: number; accuracy_std: number; f1_macro_mean: number; f1_macro_std: number };
      svm_linear: { accuracy_mean: number; accuracy_std: number; f1_macro_mean: number; f1_macro_std: number };
    };
  };
  summary: OverviewResponse["summary"];
  top_features: {
    naive_bayes: Record<string, Array<{ fitur: string; skor: number }>>;
    svm_linear: Record<string, Array<{ fitur: string; skor: number }>>;
  };
  error_analysis: Array<{
    row_id: number;
    judul: string;
    sumber: string;
    link: string;
    teks: string;
    aktual: string;
    prediksi_nb: string;
    prediksi_svm: string;
    salah_nb: boolean;
    salah_svm: boolean;
  }>;
}

export interface DatasetListResponse {
  total_all: number;
  total_filtered: number;
  page: number;
  page_size: number;
  total_pages: number;
  rows: Array<{
    row_id: number;
    judul: string;
    sumber: string;
    lembaga: string;
    label: string;
    panjang_teks: number;
    teks_ringkas: string;
    link: string;
  }>;
}

export interface DatasetDetailResponse {
  row_id: number;
  judul: string;
  sumber: string;
  lembaga: string;
  label: string;
  link: string;
  teks: string;
  panjang_teks: number;
  prediction: PredictResponse;
  same_article_count: number;
  same_article_samples: Array<{ row_id: number; label: string; teks: string }>;
}

export interface ChatSource {
  judul: string;
  sumber: string;
  lembaga?: string;
  label: string;
  link: string;
  teks: string;
  skor_kemiripan?: number;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  sources?: ChatSource[];
  errorNote?: string;
}
