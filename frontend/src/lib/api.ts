import type {
  BatchPredictResponse,
  ChatSource,
  DatasetDetailResponse,
  DatasetListResponse,
  ExploreResponse,
  ModelFullResponse,
  OverviewResponse,
  PredictResponse,
} from "./types";

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      if (err?.detail) detail = String(err.detail);
    } catch {
      // keep status text
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export const api = {
  getOverview: () => jsonFetch<OverviewResponse>("/api/overview"),
  getModelFull: () => jsonFetch<ModelFullResponse>("/api/model"),

  getExplore: (params: {
    labels: string[];
    sources: string[];
    minLen?: number;
    maxLen?: number;
    q?: string;
    topN?: number;
    ngramMode?: string;
  }) => {
    const sp = new URLSearchParams();
    params.labels.forEach((l) => sp.append("labels", l));
    params.sources.forEach((s) => sp.append("sources", s));
    if (params.minLen !== undefined) sp.set("min_len", String(params.minLen));
    if (params.maxLen !== undefined) sp.set("max_len", String(params.maxLen));
    if (params.q) sp.set("q", params.q);
    if (params.topN) sp.set("top_n", String(params.topN));
    if (params.ngramMode) sp.set("ngram_mode", params.ngramMode);
    return jsonFetch<ExploreResponse>(`/api/explore?${sp.toString()}`);
  },

  buildExploreQuery: (params: {
    labels: string[];
    sources: string[];
    minLen?: number;
    maxLen?: number;
    q?: string;
  }) => {
    const sp = new URLSearchParams();
    params.labels.forEach((l) => sp.append("labels", l));
    params.sources.forEach((s) => sp.append("sources", s));
    if (params.minLen !== undefined) sp.set("min_len", String(params.minLen));
    if (params.maxLen !== undefined) sp.set("max_len", String(params.maxLen));
    if (params.q) sp.set("q", params.q);
    return sp.toString();
  },

  predict: (teks: string, judul = "") =>
    jsonFetch<PredictResponse>("/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teks, judul }),
    }),

  predictBatch: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return jsonFetch<BatchPredictResponse>("/api/predict/batch", {
      method: "POST",
      body: form,
    });
  },

  getDataset: (params: {
    q?: string;
    labels?: string[];
    sources?: string[];
    page?: number;
    pageSize?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set("q", params.q);
    params.labels?.forEach((l) => sp.append("labels", l));
    params.sources?.forEach((s) => sp.append("sources", s));
    if (params.page) sp.set("page", String(params.page));
    if (params.pageSize) sp.set("page_size", String(params.pageSize));
    return jsonFetch<DatasetListResponse>(`/api/dataset?${sp.toString()}`);
  },

  getDatasetDetail: (rowId: number) => jsonFetch<DatasetDetailResponse>(`/api/dataset/${rowId}`),

  streamChat: async (
    messages: Array<{ role: string; content: string }>,
    onToken: (chunk: string) => void,
    onDone: (meta: { sources?: ChatSource[]; fallback_used?: boolean; error_note?: string }) => void,
    signal?: AbortSignal,
  ) => {
    const res = await fetch("/api/chat/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, use_tools: true }),
      signal,
    });
    if (!res.ok || !res.body) {
      throw new Error(`Gagal menghubungi server chat (HTTP ${res.status}).`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";
      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith("data:")) continue;
        try {
          const evt = JSON.parse(line.slice(5).trim());
          if (evt.type === "token" && typeof evt.text === "string") {
            onToken(evt.text);
          } else if (evt.type === "done") {
            onDone(evt.meta || {});
          }
        } catch {
          // ignore malformed partial frame
        }
      }
    }
  },
};
