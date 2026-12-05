import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, DownloadSimple, Funnel, MagnifyingGlass, SpinnerGap, X } from "@phosphor-icons/react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../lib/api";
import type { ExploreResponse, OverviewResponse } from "../lib/types";
import {
  EmptyStateCard,
  ErrorStateCard,
  LABEL_META,
  LABEL_ORDER,
  LabelBadge,
  PageTransition,
  SkeletonCard,
} from "../components/MotionPrimitives";
import { Button, FeaturePageHeader, GlassCard } from "../components/ui/primitives";
import { GlassSelect } from "../components/ui/GlassSelect";

const TOP_N_OPTIONS = [10, 15, 20, 25, 30].map((n) => ({ value: n, label: `Top ${n}` }));
const NGRAM_MODE_OPTIONS = [
  { value: "both" as const, label: "Unigram + Bigram" },
  { value: "unigram" as const, label: "Unigram" },
  { value: "bigram" as const, label: "Bigram" },
];

const GLASS_TOOLTIP_STYLE = {
  backgroundColor: "rgba(9, 36, 20, 0.94)",
  border: "1px solid rgba(111,207,151,0.28)",
  borderRadius: 12,
  color: "#FFFFFF",
  fontSize: 12,
  backdropFilter: "blur(8px)",
};

export default function ExplorationPage() {
  const [searchParams] = useSearchParams();
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [selLabels, setSelLabels] = useState<string[]>(() => {
    const param = searchParams.get("label");
    return param && (LABEL_ORDER as readonly string[]).includes(param) ? [param] : [...LABEL_ORDER];
  });
  const [selSources, setSelSources] = useState<string[]>([]);
  const [minLen, setMinLen] = useState(0);
  const [maxLen, setMaxLen] = useState(5000);
  const [debouncedRange, setDebouncedRange] = useState<{ min: number; max: number } | null>(null);
  const [keyword, setKeyword] = useState("");
  const [debouncedKw, setDebouncedKw] = useState("");
  const [topN, setTopN] = useState(15);
  const [ngramMode, setNgramMode] = useState<"both" | "unigram" | "bigram">("both");
  const [activeTab, setActiveTab] = useState<string>(LABEL_ORDER[0]);

  const [explore, setExplore] = useState<ExploreResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [retryTick, setRetryTick] = useState(0);
  const [wcLoading, setWcLoading] = useState(false);
  const wcImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    void api
      .getOverview()
      .then((ov) => {
        setOverview(ov);
        setSelSources(ov.sources);
        setMinLen(ov.length_bounds.min);
        setMaxLen(ov.length_bounds.max);
        setDebouncedRange({ min: ov.length_bounds.min, max: ov.length_bounds.max });
      })
      .catch((e) => {
        setErr(e instanceof Error ? e.message : "Gagal memuat metadata eksplorasi.");
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedKw(keyword.trim()), 260);
    return () => window.clearTimeout(t);
  }, [keyword]);

  useEffect(() => {
    if (!overview) return;
    const t = window.setTimeout(() => {
      setDebouncedRange({ min: minLen, max: maxLen });
    }, 260);
    return () => window.clearTimeout(t);
  }, [overview, minLen, maxLen]);

  useEffect(() => {
    if (selLabels.length > 0 && !selLabels.includes(activeTab)) {
      setActiveTab(selLabels[0]);
    }
  }, [selLabels, activeTab]);

  useEffect(() => {
    if (!overview || !debouncedRange) return;

    if (selLabels.length === 0 || selSources.length === 0) {
      setLoading(false);
      setErr("");
      setExplore({
        total_all: overview.dataset_summary.total_rows,
        total_filtered: 0,
        unique_articles: 0,
        avg_chars: 0,
        avg_words: 0,
        label_distribution: LABEL_ORDER.map((cls) => ({
          label: cls,
          display: LABEL_META[cls]?.display || cls,
          count: 0,
          pct: 0,
        })),
        length_stats: [],
        heatmap: [],
        top_articles: [],
        ngrams_by_label: { "beresiko stunting": [], sehat: [], stunting: [] },
      });
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErr("");
    api
      .getExplore({
        labels: selLabels,
        sources: selSources,
        minLen: debouncedRange.min,
        maxLen: debouncedRange.max,
        q: debouncedKw || undefined,
        topN,
        ngramMode,
      })
      .then((res) => {
        if (!cancelled) setExplore(res);
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Gagal memuat data eksplorasi.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [overview, selLabels, selSources, debouncedRange, debouncedKw, topN, ngramMode, retryTick]);

  const toggleLabel = (cls: string) => {
    setSelLabels((prev) => (prev.includes(cls) ? prev.filter((x) => x !== cls) : [...prev, cls]));
  };

  const toggleSource = (src: string) => {
    setSelSources((prev) => (prev.includes(src) ? prev.filter((x) => x !== src) : [...prev, src]));
  };

  const handleMinLenChange = (val: number) => {
    setMinLen(val);
    if (val > maxLen) setMaxLen(val);
  };

  const handleMaxLenChange = (val: number) => {
    setMaxLen(val);
    if (val < minLen) setMinLen(val);
  };

  const allLabelsSelected = selLabels.length === LABEL_ORDER.length;
  const allSourcesSelected = overview ? selSources.length === overview.sources.length : true;
  const hasFilterActive = Boolean(
    overview &&
      (!allLabelsSelected ||
        !allSourcesSelected ||
        minLen > overview.length_bounds.min ||
        maxLen < overview.length_bounds.max ||
        keyword.trim().length > 0),
  );

  const resetFilters = () => {
    if (!overview) return;
    setSelLabels([...LABEL_ORDER]);
    setSelSources(overview.sources);
    setMinLen(overview.length_bounds.min);
    setMaxLen(overview.length_bounds.max);
    setDebouncedRange({ min: overview.length_bounds.min, max: overview.length_bounds.max });
    setKeyword("");
    setDebouncedKw("");
  };

  const queryStr = useMemo(() => {
    if (!debouncedRange) return "";
    return api.buildExploreQuery({
      labels: selLabels,
      sources: selSources,
      minLen: debouncedRange.min,
      maxLen: debouncedRange.max,
      q: debouncedKw || undefined,
    });
  }, [selLabels, selSources, debouncedRange, debouncedKw]);

  const visibleLabelDist = useMemo(() => {
    if (!explore) return [];
    return explore.label_distribution.filter((d) => selLabels.includes(d.label));
  }, [explore, selLabels]);

  const activeClassCount = useMemo(() => {
    return explore?.label_distribution.find((d) => d.label === activeTab)?.count ?? 0;
  }, [explore, activeTab]);

  const activeNgrams = useMemo(() => {
    return explore?.ngrams_by_label[activeTab] || [];
  }, [explore, activeTab]);

  const wcUrl = useMemo(() => {
    if (!debouncedRange || selLabels.length === 0 || selSources.length === 0 || activeClassCount === 0) {
      return "";
    }
    return `/api/explore/wordcloud?label=${encodeURIComponent(activeTab)}&${queryStr}`;
  }, [activeTab, queryStr, debouncedRange, selLabels.length, selSources.length, activeClassCount]);

  useEffect(() => {
    if (!wcUrl) {
      setWcLoading(false);
      return;
    }
    setWcLoading(true);
    const raf = requestAnimationFrame(() => {
      if (wcImgRef.current?.complete && wcImgRef.current.naturalWidth > 0) {
        setWcLoading(false);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [wcUrl]);

  const maxHeatVal = useMemo(() => {
    if (!explore) return 1;
    let m = 1;
    explore.heatmap.forEach((r) => {
      m = Math.max(m, r.beresiko_stunting, r.sehat, r.stunting);
    });
    return m;
  }, [explore]);

  const heatBg = (val: number) => {
    const ratio = val / maxHeatVal;
    if (ratio === 0) return { bg: "rgba(15,61,34,0.05)", fg: "#525E57" };
    if (ratio < 0.25) return { bg: "#DDF3E6", fg: "#0F3D22" };
    if (ratio < 0.6) return { bg: "#5CC988", fg: "#092414" };
    return { bg: "#14532D", fg: "#FFFFFF" };
  };

  const canDownloadCsv = Boolean(explore && explore.total_filtered > 0 && selLabels.length > 0 && selSources.length > 0);

  return (
    <PageTransition>
      <div className="space-y-5">
        <FeaturePageHeader
          title="Eksplorasi Data"
          action={
            canDownloadCsv ? (
              <a
                href={`/api/explore/export-csv?${queryStr}`}
                download="dataset_stunting_terfilter.csv"
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-full emerald-btn-glow text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-all"
              >
                <DownloadSimple size={17} weight="bold" aria-hidden="true" />
                <span>Unduh CSV</span>
              </a>
            ) : (
              <Button variant="primary" size="md" disabled className="w-full sm:w-auto">
                <DownloadSimple size={17} weight="bold" aria-hidden="true" />
                <span>Unduh CSV</span>
              </Button>
            )
          }
        />

        <GlassCard className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-zinc-950">
              <Funnel size={16} weight="bold" className="text-brand-700" aria-hidden="true" />
              <span>Filter Korpus</span>
              {loading && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                  <SpinnerGap size={14} className="animate-spin" aria-hidden="true" />
                  <span>Memuat...</span>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasFilterActive}
              className="min-h-[44px] sm:min-h-0 text-xs font-bold text-brand-700 hover:text-brand-900 hover:underline px-2 py-1 disabled:opacity-35"
            >
              Reset
            </button>
          </div>

          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4 min-w-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-zinc-700">Label</span>
                {!allLabelsSelected && (
                  <button
                    type="button"
                    onClick={() => setSelLabels([...LABEL_ORDER])}
                    className="text-xs font-bold text-brand-700 hover:underline"
                  >
                    Semua
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {LABEL_ORDER.map((cls) => {
                  const active = selLabels.includes(cls);
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => toggleLabel(cls)}
                      aria-pressed={active}
                      className={`min-h-[44px] sm:min-h-[38px] px-3.5 rounded-full text-xs font-bold border transition-all ${
                        active
                          ? "bg-brand-100/95 text-brand-900 border-brand-700 shadow-[0_0_12px_-4px_rgba(46,158,91,0.3)]"
                          : "bg-white/80 text-zinc-700 border-[#7C8F84] hover:border-brand-700"
                      }`}
                    >
                      {LABEL_META[cls].display}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 min-w-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-zinc-700">Sumber</span>
                {overview && !allSourcesSelected && (
                  <button
                    type="button"
                    onClick={() => setSelSources(overview.sources)}
                    className="text-xs font-bold text-brand-700 hover:underline"
                  >
                    Semua
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(overview?.sources || []).map((src) => {
                  const active = selSources.includes(src);
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => toggleSource(src)}
                      aria-pressed={active}
                      className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-full text-xs font-semibold border transition-all ${
                        active
                          ? "bg-brand-100/95 text-brand-900 border-brand-700 shadow-[0_0_12px_-4px_rgba(46,158,91,0.28)]"
                          : "bg-white/80 text-zinc-700 border-[#7C8F84] hover:border-brand-700"
                      }`}
                    >
                      {src}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-3 min-w-0 space-y-2">
              <label htmlFor="explore-keyword" className="block text-xs font-bold text-zinc-700">
                Kata Kunci
              </label>
              <div className="relative">
                <MagnifyingGlass size={16} className="absolute left-3.5 top-3.5 text-[#525E57]" aria-hidden="true" />
                <input
                  id="explore-keyword"
                  type="search"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="anemia, vaksin..."
                  className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#7C8F84] bg-white/90 text-sm text-zinc-950 placeholder:text-zinc-500 transition-colors"
                />
                {keyword.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setKeyword("")}
                    aria-label="Hapus kata kunci"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-[#525E57] hover:bg-brand-100 hover:text-brand-900 inline-flex items-center justify-center transition-colors"
                  >
                    <X size={15} weight="bold" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {overview && (() => {
            const span = Math.max(1, overview.length_bounds.max - overview.length_bounds.min);
            const minPct = ((minLen - overview.length_bounds.min) / span) * 100;
            const maxPct = ((maxLen - overview.length_bounds.min) / span) * 100;
            return (
              <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-emerald-950/[0.08]">
                <div>
                  <label htmlFor="min-len-slider" className="flex justify-between text-xs font-semibold text-zinc-700 mb-2">
                    <span>Min panjang karakter</span>
                    <strong className="text-zinc-950 font-mono-num">{minLen.toLocaleString("id-ID")}</strong>
                  </label>
                  <input
                    id="min-len-slider"
                    type="range"
                    min={overview.length_bounds.min}
                    max={overview.length_bounds.max}
                    value={minLen}
                    onChange={(e) => handleMinLenChange(Number(e.target.value))}
                    style={{ "--range-pct": `${minPct}%` } as CSSProperties}
                    className="w-full glass-range"
                  />
                </div>
                <div>
                  <label htmlFor="max-len-slider" className="flex justify-between text-xs font-semibold text-zinc-700 mb-2">
                    <span>Maks panjang karakter</span>
                    <strong className="text-zinc-950 font-mono-num">{maxLen.toLocaleString("id-ID")}</strong>
                  </label>
                  <input
                    id="max-len-slider"
                    type="range"
                    min={overview.length_bounds.min}
                    max={overview.length_bounds.max}
                    value={maxLen}
                    onChange={(e) => handleMaxLenChange(Number(e.target.value))}
                    style={{ "--range-pct": `${maxPct}%` } as CSSProperties}
                    className="w-full glass-range"
                  />
                </div>
              </div>
            );
          })()}
        </GlassCard>

        {err && <ErrorStateCard message={err} onRetry={() => setRetryTick((n) => n + 1)} />}

        {explore && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {[
              ["Baris Terfilter", `${explore.total_filtered.toLocaleString("id-ID")}`],
              ["Artikel Unik", `${explore.unique_articles.toLocaleString("id-ID")}`],
              ["Rata-rata Karakter", `${explore.avg_chars}`],
              ["Rata-rata Kata", `${explore.avg_words}`],
            ].map(([lbl, val]) => (
              <GlassCard interactive key={lbl} className="p-4">
                <div className="text-xs font-semibold text-[#525E57]">{lbl}</div>
                <div className="font-mono-num text-2xl font-extrabold text-zinc-950 mt-1">{val}</div>
              </GlassCard>
            ))}
          </div>
        )}

        {loading && !explore ? (
          <div className="grid lg:grid-cols-2 gap-4">
            <SkeletonCard className="h-72" label="Memuat distribusi kelas..." />
            <SkeletonCard className="h-72" label="Memuat statistik panjang teks..." />
          </div>
        ) : explore && explore.total_filtered === 0 ? (
          <EmptyStateCard
            title={
              selLabels.length === 0 || selSources.length === 0
                ? "Pilih minimal satu Label dan Sumber"
                : "Tidak ada data yang cocok dengan filter"
            }
            description="Atur ulang label, sumber, atau kata kunci untuk menampilkan visualisasi."
            action={
              <Button variant="primary" size="md" onClick={resetFilters}>
                Reset Filter
              </Button>
            }
          />
        ) : explore ? (
          <>
            <div className="grid lg:grid-cols-2 gap-4">
              <GlassCard className="p-4 sm:p-5">
                <h2 className="text-sm font-bold text-zinc-950 mb-3">Distribusi Kelas pada Data Terfilter</h2>
                <div className="h-[260px] sm:h-[270px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={visibleLabelDist} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,61,34,0.07)" vertical={false} />
                      <XAxis dataKey="display" interval={0} tick={{ fill: "#3F4B44", fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                      <YAxis width={44} tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "rgba(46,158,91,0.08)" }} contentStyle={GLASS_TOOLTIP_STYLE} />
                      <Bar dataKey="count" name="Jumlah" radius={[10, 10, 4, 4]} maxBarSize={60}>
                        {visibleLabelDist.map((d) => (
                          <Cell key={d.label} fill={LABEL_META[d.label]?.bar || "#1F6B3B"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </GlassCard>

              <GlassCard className="p-4 sm:p-5">
                <h2 className="text-sm font-bold text-zinc-950 mb-3">Sebaran Panjang Karakter (Median, Rata-rata, Q3)</h2>
                <div className="h-[260px] sm:h-[270px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={explore.length_stats} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,61,34,0.07)" vertical={false} />
                      <XAxis dataKey="display" interval={0} tick={{ fill: "#3F4B44", fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                      <YAxis width={44} tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "rgba(46,158,91,0.08)" }} contentStyle={GLASS_TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="median" name="Median" fill="#5CC988" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="mean" name="Rata-rata" fill="#1F6B3B" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="q3" name="Q3" fill="#0F3D22" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </GlassCard>

              <GlassCard className="p-4 sm:p-5 overflow-x-auto">
                <h2 className="text-sm font-bold text-zinc-950 mb-3">Matriks Sumber Artikel vs Label</h2>
                <table className="w-full text-xs border-separate border-spacing-1.5 min-w-[420px]">
                  <thead>
                    <tr className="text-[#525E57] font-bold">
                      <th className="text-left py-2 px-2">Sumber</th>
                      <th className="text-center py-2 px-2">Beresiko</th>
                      <th className="text-center py-2 px-2">Sehat</th>
                      <th className="text-center py-2 px-2">Stunting</th>
                      <th className="text-right py-2 px-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {explore.heatmap.map((row) => {
                      const cB = heatBg(row.beresiko_stunting);
                      const cS = heatBg(row.sehat);
                      const cSt = heatBg(row.stunting);
                      return (
                        <tr key={row.sumber}>
                          <td className="py-2 px-2 font-semibold text-zinc-950">{row.sumber}</td>
                          <td className="text-center py-2.5 px-2 rounded-xl font-bold font-mono-num" style={{ backgroundColor: cB.bg, color: cB.fg }}>
                            {row.beresiko_stunting.toLocaleString("id-ID")}
                          </td>
                          <td className="text-center py-2.5 px-2 rounded-xl font-bold font-mono-num" style={{ backgroundColor: cS.bg, color: cS.fg }}>
                            {row.sehat.toLocaleString("id-ID")}
                          </td>
                          <td className="text-center py-2.5 px-2 rounded-xl font-bold font-mono-num" style={{ backgroundColor: cSt.bg, color: cSt.fg }}>
                            {row.stunting.toLocaleString("id-ID")}
                          </td>
                          <td className="text-right py-2 px-2 font-extrabold text-zinc-950 font-mono-num">
                            {row.total.toLocaleString("id-ID")}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </GlassCard>

              <GlassCard className="p-4 sm:p-5">
                <h2 className="text-sm font-bold text-zinc-950 mb-3">15 Artikel dengan Potongan Teks Terbanyak</h2>
                <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                  {explore.top_articles.map((art, i) => {
                    const maxP = explore.top_articles[0]?.potongan || 1;
                    const pct = (art.potongan / maxP) * 100;
                    return (
                      <div key={i} className="text-xs">
                        <div className="flex justify-between gap-2 mb-1">
                          <a
                            href={art.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-zinc-950 hover:text-brand-700 hover:underline truncate inline-flex items-center gap-1"
                            title={art.judul}
                          >
                            <span className="truncate">{i + 1}. {art.judul}</span>
                            <ArrowUpRight size={12} className="shrink-0 text-[#525E57]" aria-hidden="true" />
                          </a>
                          <span className="font-bold text-brand-900 font-mono-num shrink-0">{art.potongan}</span>
                        </div>
                        <div className="h-2 rounded-full bg-emerald-950/[0.06] overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-brand-900 to-brand-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            </div>

            <GlassCard className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-zinc-950">Word Cloud &amp; Frekuensi N-Gram per Kelas</h2>
                <div className="flex flex-wrap items-center gap-2.5">
                  <GlassSelect
                    ariaLabel="Jumlah Top N"
                    value={topN}
                    options={TOP_N_OPTIONS}
                    onChange={(v) => setTopN(v)}
                    align="right"
                    className="w-[112px]"
                  />
                  <GlassSelect
                    ariaLabel="Mode N-Gram"
                    value={ngramMode}
                    options={NGRAM_MODE_OPTIONS}
                    onChange={(v) => setNgramMode(v)}
                    align="right"
                    className="w-[172px]"
                  />
                </div>
              </div>

              <div
                className="inline-flex flex-wrap p-1 rounded-full bg-emerald-950/[0.05] border border-emerald-950/[0.08] gap-1"
                role="tablist"
              >
                {LABEL_ORDER.filter((cls) => selLabels.includes(cls)).map((cls) => {
                  const cnt = explore.label_distribution.find((d) => d.label === cls)?.count ?? 0;
                  return (
                    <button
                      key={cls}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === cls}
                      onClick={() => setActiveTab(cls)}
                      className={`relative min-h-[44px] sm:min-h-[36px] px-4 text-xs font-bold rounded-full transition-colors inline-flex items-center gap-1.5 ${
                        activeTab === cls ? "text-brand-900" : "text-zinc-700 hover:text-zinc-950"
                      }`}
                    >
                      {activeTab === cls && (
                        <motion.span
                          layoutId="explore-wc-tab"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="absolute inset-0 bg-white rounded-full shadow-xs border border-brand-500/30"
                        />
                      )}
                      <span className="relative z-10">{LABEL_META[cls].display}</span>
                      <span className="relative z-10 text-xs font-mono-num text-[#525E57]">
                        {cnt.toLocaleString("id-ID")}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeClassCount === 0 ? (
                <div className="rounded-2xl bg-white/60 border border-emerald-950/[0.08] p-6 text-center text-sm text-[#525E57]">
                  Tidak ada data untuk kelas ini pada filter aktif.
                </div>
              ) : (
                <div className="grid lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-6 min-w-0 space-y-3">
                    <div className="flex items-center justify-between">
                      <LabelBadge label={activeTab} />
                      {wcUrl && (
                        <a
                          href={wcUrl}
                          download={`wordcloud_${activeTab.replace(/\s+/g, "_")}.svg`}
                          className="min-h-[44px] sm:min-h-0 px-2 sm:px-0 text-xs font-bold text-brand-700 hover:text-brand-900 hover:underline inline-flex items-center gap-1"
                        >
                          <DownloadSimple size={14} aria-hidden="true" />
                          Unduh SVG
                        </a>
                      )}
                    </div>
                    <div className="relative rounded-2xl border border-emerald-950/[0.08] bg-white p-2 overflow-hidden min-h-[200px] sm:min-h-[220px] flex items-center justify-center">
                      {wcLoading && (
                        <div className="absolute inset-0 bg-white/85 flex items-center justify-center gap-2 text-xs font-semibold text-zinc-700">
                          <SpinnerGap size={16} className="animate-spin text-brand-700" aria-hidden="true" />
                          <span>Memuat Word Cloud...</span>
                        </div>
                      )}
                      {wcUrl && (
                        <img
                          ref={wcImgRef}
                          key={wcUrl}
                          src={wcUrl}
                          onLoad={() => setWcLoading(false)}
                          onError={() => setWcLoading(false)}
                          alt={`Word Cloud ${LABEL_META[activeTab]?.display || activeTab}`}
                          width={900}
                          height={440}
                          className="w-full h-auto rounded-xl"
                        />
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-6 min-w-0">
                    {activeNgrams.length === 0 ? (
                      <div className="rounded-2xl bg-white/60 border border-emerald-950/[0.08] p-6 text-xs text-[#525E57]">
                        Kosakata tidak cukup untuk grafik N-Gram.
                      </div>
                    ) : (
                      <div className="h-[340px] w-full min-w-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={activeNgrams}
                            layout="vertical"
                            margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,61,34,0.07)" horizontal={false} />
                            <XAxis type="number" tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                            <YAxis
                              dataKey="term"
                              type="category"
                              width={96}
                              tick={{ fill: "#0F172A", fontSize: 11, fontWeight: 600 }}
                              tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}...` : v)}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip cursor={{ fill: "rgba(46,158,91,0.08)" }} contentStyle={GLASS_TOOLTIP_STYLE} />
                            <Bar dataKey="count" name="Frekuensi" fill={LABEL_META[activeTab]?.bar || "#1F6B3B"} radius={[0, 8, 8, 0]} maxBarSize={18} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </GlassCard>
          </>
        ) : null}
      </div>
    </PageTransition>
  );
}
