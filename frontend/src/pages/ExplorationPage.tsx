import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, DownloadSimple, Funnel, MagnifyingGlass, SpinnerGap } from "@phosphor-icons/react";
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

  // Debounce keyword input agar tidak membanjiri server saat mengetik
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedKw(keyword.trim()), 260);
    return () => window.clearTimeout(t);
  }, [keyword]);

  // Debounce slider panjang teks agar tidak memicu puluhan request & wordcloud PNG saat digeser
  useEffect(() => {
    if (!overview) return;
    const t = window.setTimeout(() => {
      setDebouncedRange({ min: minLen, max: maxLen });
    }, 260);
    return () => window.clearTimeout(t);
  }, [overview, minLen, maxLen]);

  // Pastikan tab Word Cloud & N-Gram selalu menunjuk ke kelas yang sedang aktif di filter
  useEffect(() => {
    if (selLabels.length > 0 && !selLabels.includes(activeTab)) {
      setActiveTab(selLabels[0]);
    }
  }, [selLabels, activeTab]);

  // Fetch data eksplorasi terfilter; bila 0 label atau 0 sumber dipilih, hasil harus 0 baris (bukan seluruh data)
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
        label_distribution: [],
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
        q: debouncedKw,
        topN,
        ngramMode,
      })
      .then((res) => {
        if (!cancelled) {
          setExplore(res);
          // Jika tab aktif tidak memiliki baris di hasil filter, otomatis pindah ke kelas yang ada datanya
          const activeDist = res.label_distribution.find((d) => d.label === activeTab);
          if (!activeDist || activeDist.count === 0) {
            const firstNonEmpty = res.label_distribution.find((d) => d.count > 0);
            if (firstNonEmpty) setActiveTab(firstNonEmpty.label);
          }
        }
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Gagal memuat eksplorasi.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overview, selLabels, selSources, debouncedRange, debouncedKw, topN, ngramMode, retryTick]);

  const toggleLabel = (lbl: string) => {
    setSelLabels((prev) => (prev.includes(lbl) ? prev.filter((x) => x !== lbl) : [...prev, lbl]));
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

  const resetFilters = () => {
    if (!overview) return;
    setSelLabels([...LABEL_ORDER]);
    setSelSources(overview.sources);
    setMinLen(overview.length_bounds.min);
    setMaxLen(overview.length_bounds.max);
    setDebouncedRange({ min: overview.length_bounds.min, max: overview.length_bounds.max });
    setKeyword("");
    setDebouncedKw("");
    setActiveTab(LABEL_ORDER[0]);
  };

  const allLabelsSelected = selLabels.length === LABEL_ORDER.length;
  const allSourcesSelected = overview ? selSources.length === overview.sources.length : false;
  const hasFilterActive = Boolean(
    overview &&
      (!allLabelsSelected ||
        !allSourcesSelected ||
        minLen !== overview.length_bounds.min ||
        maxLen !== overview.length_bounds.max ||
        debouncedKw.length > 0),
  );

  const queryStr = useMemo(
    () =>
      api.buildExploreQuery({
        labels: selLabels,
        sources: selSources,
        minLen: debouncedRange?.min,
        maxLen: debouncedRange?.max,
        q: debouncedKw,
      }),
    [selLabels, selSources, debouncedRange, debouncedKw],
  );

  // Hanya tampilkan kelas yang dipilih pada grafik distribusi agar selaras dengan filter aktif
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
    if (ratio === 0) return { bg: "#F4F6F5", fg: "#4B5563" };
    if (ratio < 0.25) return { bg: "#DDF0E4", fg: "#0F3D22" };
    if (ratio < 0.6) return { bg: "#6FCF97", fg: "#0F3D22" };
    return { bg: "#14532D", fg: "#FFFFFF" };
  };

  const canDownloadCsv = Boolean(explore && explore.total_filtered > 0 && selLabels.length > 0 && selSources.length > 0);

  // Ringkasan proporsi dinamis mengikuti data yang sedang terfilter
  const dynamicPctByLabel = useMemo(() => {
    const map: Record<string, number> = { "beresiko stunting": 0, sehat: 0, stunting: 0 };
    explore?.label_distribution.forEach((d) => {
      map[d.label] = d.pct;
    });
    return map;
  }, [explore]);

  return (
    <PageTransition>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-[1.95rem] font-extrabold tracking-tight text-[#111827]">
              Eksplorasi Data
            </h1>
            <p className="text-sm text-[#4B5563] mt-0.5">
              Saring dataset secara real-time berdasarkan label, sumber domain, panjang karakter, dan kata kunci.
            </p>
          </div>
          {canDownloadCsv ? (
            <a
              href={`/api/explore/export-csv?${queryStr}`}
              download="dataset_stunting_terfilter.csv"
              className="w-full sm:w-auto min-h-[44px] px-4 rounded-[10px] bg-[#1F6B3B] hover:bg-[#0F3D22] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <DownloadSimple size={17} weight="bold" aria-hidden="true" />
              <span>Unduh Data Terfilter (CSV)</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="w-full sm:w-auto min-h-[44px] px-4 rounded-[10px] bg-[#1F6B3B] text-white font-bold text-sm inline-flex items-center justify-center gap-2 opacity-45"
            >
              <DownloadSimple size={17} weight="bold" aria-hidden="true" />
              <span>Unduh Data Terfilter (CSV)</span>
            </button>
          )}
        </div>

        {/* Filter Card */}
        <div className="bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#111827]">
              <Funnel size={17} aria-hidden="true" />
              <span>Filter Dinamis</span>
              {loading && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F6B3B]">
                  <SpinnerGap size={14} className="animate-spin" aria-hidden="true" />
                  <span>Memperbarui...</span>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasFilterActive}
              className="text-xs font-bold text-[#0F3D22] hover:underline px-2 py-1 disabled:opacity-40"
            >
              Reset Filter
            </button>
          </div>

          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4 min-w-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-[#4B5563]">Label Kelas</span>
                {!allLabelsSelected && (
                  <button
                    type="button"
                    onClick={() => setSelLabels([...LABEL_ORDER])}
                    className="text-[0.72rem] font-bold text-[#0F3D22] hover:underline"
                  >
                    Pilih Semua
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
                      className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-[8px] text-xs font-bold border transition-colors ${
                        active
                          ? "bg-[#E6F5EC] text-[#0F3D22] border-[#1F6B3B]"
                          : "bg-white text-[#4B5563] border-[#D5DDD8] hover:border-[#85948B]"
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
                <span className="text-xs font-bold text-[#4B5563]">Sumber Domain</span>
                {overview && !allSourcesSelected && (
                  <button
                    type="button"
                    onClick={() => setSelSources(overview.sources)}
                    className="text-[0.72rem] font-bold text-[#0F3D22] hover:underline"
                  >
                    Pilih Semua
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
                      className={`min-h-[44px] sm:min-h-[36px] px-2.5 rounded-[8px] text-xs font-semibold border transition-colors ${
                        active
                          ? "bg-[#E6F5EC] text-[#0F3D22] border-[#1F6B3B]"
                          : "bg-white text-[#4B5563] border-[#D5DDD8] hover:border-[#85948B]"
                      }`}
                    >
                      {src}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-3 min-w-0 space-y-2">
              <label htmlFor="explore-keyword" className="block text-xs font-bold text-[#4B5563]">
                Kata Kunci (judul / teks)
              </label>
              <div className="relative">
                <MagnifyingGlass size={16} className="absolute left-3 top-3.5 text-[#525E57]" aria-hidden="true" />
                <input
                  id="explore-keyword"
                  type="search"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Contoh: anemia, vaksin..."
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-[10px] border border-[#85948B] text-sm bg-white"
                />
              </div>
            </div>
          </div>

          {overview && (
            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#EEF2F0]">
              <div>
                <label htmlFor="min-len-slider" className="flex justify-between text-xs font-semibold text-[#4B5563] mb-1">
                  <span>Panjang minimum</span>
                  <strong className="text-[#111827] tabular-nums">{minLen.toLocaleString("id-ID")} karakter</strong>
                </label>
                <input
                  id="min-len-slider"
                  type="range"
                  min={overview.length_bounds.min}
                  max={overview.length_bounds.max}
                  value={minLen}
                  onChange={(e) => handleMinLenChange(Number(e.target.value))}
                  className="w-full accent-[#1F6B3B]"
                />
              </div>
              <div>
                <label htmlFor="max-len-slider" className="flex justify-between text-xs font-semibold text-[#4B5563] mb-1">
                  <span>Panjang maksimum</span>
                  <strong className="text-[#111827] tabular-nums">{maxLen.toLocaleString("id-ID")} karakter</strong>
                </label>
                <input
                  id="max-len-slider"
                  type="range"
                  min={overview.length_bounds.min}
                  max={overview.length_bounds.max}
                  value={maxLen}
                  onChange={(e) => handleMaxLenChange(Number(e.target.value))}
                  className="w-full accent-[#1F6B3B]"
                />
              </div>
            </div>
          )}
        </div>

        {err && <ErrorStateCard message={err} onRetry={() => setRetryTick((n) => n + 1)} />}

        {/* Summary Strip */}
        {explore && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              [
                "Baris Terfilter",
                `${explore.total_filtered.toLocaleString("id-ID")}`,
                `${((explore.total_filtered / (explore.total_all || 1)) * 100).toFixed(1)}% dari total`,
              ],
              ["Artikel Unik", `${explore.unique_articles.toLocaleString("id-ID")}`, "tautan berbeda"],
              ["Rata-rata Karakter", `${explore.avg_chars}`, "karakter per potongan"],
              ["Rata-rata Kata", `${explore.avg_words}`, "kata per potongan"],
            ].map(([lbl, val, sub]) => (
              <div key={lbl} className="bg-white border border-[#D5DDD8] rounded-2xl p-4">
                <div className="text-xs font-semibold text-[#4B5563]">{lbl}</div>
                <div className="text-2xl font-extrabold text-[#111827] tabular-nums my-0.5">{val}</div>
                <div className="text-xs text-[#525E57]">{sub}</div>
              </div>
            ))}
          </div>
        )}

        {explore && explore.total_filtered > 0 && (
          <div className="rounded-xl bg-[#E6F5EC] border border-[#2E9E5B]/30 px-4 py-3 text-xs sm:text-sm text-[#14532D] leading-relaxed">
            <strong>Proporsi Kelas pada Filter Aktif:</strong> <code>stunting</code>{" "}
            <strong className="tabular-nums">{dynamicPctByLabel.stunting.toFixed(1)}%</strong>,{" "}
            <code>beresiko stunting</code>{" "}
            <strong className="tabular-nums">{dynamicPctByLabel["beresiko stunting"].toFixed(1)}%</strong>, dan{" "}
            <code>sehat</code>{" "}
            <strong className="tabular-nums">{dynamicPctByLabel.sehat.toFixed(1)}%</strong>. Karena distribusi kelas tidak seimbang, evaluasi model utama menggunakan <strong>F1-Macro</strong> agar ketiga kelas berbobot setara.
          </div>
        )}

        {loading && !explore ? (
          <div className="grid lg:grid-cols-2 gap-4">
            <SkeletonCard className="h-72" />
            <SkeletonCard className="h-72" />
          </div>
        ) : explore && explore.total_filtered === 0 ? (
          <EmptyStateCard
            title={
              selLabels.length === 0 || selSources.length === 0
                ? "Pilih minimal satu Label Kelas dan Sumber Domain"
                : "Tidak ada potongan teks yang cocok"
            }
            description={
              selLabels.length === 0 || selSources.length === 0
                ? "Aktifkan setidaknya satu label kelas dan satu domain sumber di panel filter untuk menampilkan grafik eksplorasi."
                : "Kombinasi label, domain sumber, panjang teks, atau kata kunci tidak menghasilkan data. Longgarkan filter untuk menampilkan grafik."
            }
            action={
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] px-4 rounded-[10px] bg-[#1F6B3B] hover:bg-[#0F3D22] text-white font-bold text-sm transition-colors"
              >
                Reset Semua Filter
              </button>
            }
          />
        ) : explore ? (
          <>
            {/* Charts 2x2 */}
            <div className="grid lg:grid-cols-2 gap-4">
              <div className="min-w-0 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5">
                <h2 className="text-sm font-bold text-[#111827] mb-3">
                  Berapa jumlah potongan teks per kelas pada filter aktif?
                </h2>
                <div className="h-[260px] sm:h-[270px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={visibleLabelDist} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F0" vertical={false} />
                      <XAxis dataKey="display" interval={0} tick={{ fill: "#4B5563", fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                      <YAxis width={44} tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: "#111827", border: "none", borderRadius: 10, color: "#fff", fontSize: 12 }} />
                      <Bar dataKey="count" name="Jumlah Potongan" radius={[10, 10, 4, 4]} maxBarSize={64}>
                        {visibleLabelDist.map((d) => (
                          <Cell key={d.label} fill={LABEL_META[d.label]?.bar || "#2E9E5B"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="min-w-0 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5">
                <h2 className="text-sm font-bold text-[#111827] mb-3">
                  Bagaimana sebaran panjang teks (Median, Rata-rata, Q3) per kelas?
                </h2>
                <div className="h-[260px] sm:h-[270px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={explore.length_stats} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F0" vertical={false} />
                      <XAxis dataKey="display" interval={0} tick={{ fill: "#4B5563", fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                      <YAxis width={44} tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: "#111827", border: "none", borderRadius: 10, color: "#fff", fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="median" name="Median" fill="#6FCF97" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="mean" name="Rata-rata" fill="#1F6B3B" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="q3" name="Kuartil 3 (Q3)" fill="#0F3D22" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Source x Label Heatmap */}
              <div className="min-w-0 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 overflow-x-auto">
                <h2 className="text-sm font-bold text-[#111827] mb-3">
                  Bagaimana proporsi label di setiap domain sumber?
                </h2>
                <table className="w-full text-xs border-separate border-spacing-1.5 min-w-[420px]">
                  <thead>
                    <tr className="text-[#4B5563] font-bold">
                      <th className="text-left py-2 px-2">Sumber Domain</th>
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
                          <td className="py-2 px-2 font-semibold text-[#111827]">{row.sumber}</td>
                          <td className="text-center py-2.5 px-2 rounded-lg font-bold tabular-nums" style={{ backgroundColor: cB.bg, color: cB.fg }}>
                            {row.beresiko_stunting.toLocaleString("id-ID")}
                          </td>
                          <td className="text-center py-2.5 px-2 rounded-lg font-bold tabular-nums" style={{ backgroundColor: cS.bg, color: cS.fg }}>
                            {row.sehat.toLocaleString("id-ID")}
                          </td>
                          <td className="text-center py-2.5 px-2 rounded-lg font-bold tabular-nums" style={{ backgroundColor: cSt.bg, color: cSt.fg }}>
                            {row.stunting.toLocaleString("id-ID")}
                          </td>
                          <td className="text-right py-2 px-2 font-extrabold text-[#111827] tabular-nums">
                            {row.total.toLocaleString("id-ID")}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Top 15 Articles */}
              <div className="min-w-0 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5">
                <h2 className="text-sm font-bold text-[#111827] mb-3">
                  Artikel mana yang menyumbang potongan teks terbanyak?
                </h2>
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
                            className="font-semibold text-[#111827] hover:text-[#0F3D22] hover:underline truncate inline-flex items-center gap-1"
                            title={art.judul}
                          >
                            <span className="truncate">{i + 1}. {art.judul}</span>
                            <ArrowUpRight size={12} className="shrink-0 text-[#525E57]" aria-hidden="true" />
                          </a>
                          <span className="font-bold text-[#0F3D22] tabular-nums shrink-0">{art.potongan}</span>
                        </div>
                        <div className="h-2 rounded-sm bg-[#EEF2F0] overflow-hidden">
                          <div className="h-full bg-[#1F6B3B] rounded-sm" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Word Cloud & Top N-Grams per Class */}
            <div className="bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#111827]">Word Cloud dan Top N-Gram per Kelas</h2>
                  <p className="text-xs text-[#4B5563]">Analisis kata tunggal dan pasangan kata (bigram) dominan pada filter aktif.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <label htmlFor="topn-select" className="font-semibold text-[#4B5563]">Top N:</label>
                    <select
                      id="topn-select"
                      value={topN}
                      onChange={(e) => setTopN(Number(e.target.value))}
                      className="min-h-[44px] sm:min-h-[38px] rounded-lg border border-[#85948B] px-2.5 text-xs font-bold bg-white"
                    >
                      {[10, 15, 20, 25, 30].map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <label htmlFor="ngram-select" className="font-semibold text-[#4B5563]">N-Gram:</label>
                    <select
                      id="ngram-select"
                      value={ngramMode}
                      onChange={(e) => setNgramMode(e.target.value as "both" | "unigram" | "bigram")}
                      className="min-h-[44px] sm:min-h-[38px] rounded-lg border border-[#85948B] px-2.5 text-xs font-bold bg-white"
                    >
                      <option value="both">Unigram + Bigram</option>
                      <option value="unigram">Hanya Unigram</option>
                      <option value="bigram">Hanya Bigram</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="inline-flex flex-wrap p-1 rounded-[10px] bg-[#F4F6F5] border border-[#D5DDD8] gap-1" role="tablist">
                {LABEL_ORDER.filter((cls) => selLabels.includes(cls)).map((cls) => {
                  const cnt = explore.label_distribution.find((d) => d.label === cls)?.count ?? 0;
                  return (
                    <button
                      key={cls}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === cls}
                      onClick={() => setActiveTab(cls)}
                      className={`relative min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 text-xs font-bold rounded-[8px] transition-colors inline-flex items-center gap-1.5 ${
                        activeTab === cls ? "text-[#0F3D22]" : "text-[#4B5563] hover:text-[#111827]"
                      }`}
                    >
                      {activeTab === cls && (
                        <motion.span
                          layoutId="explore-wc-tab"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="absolute inset-0 bg-white rounded-[8px] border border-[#D5DDD8]"
                        />
                      )}
                      <span className="relative z-10">{LABEL_META[cls].display}</span>
                      <span className="relative z-10 text-[0.7rem] font-semibold text-[#525E57] tabular-nums">
                        ({cnt.toLocaleString("id-ID")})
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeClassCount === 0 ? (
                <div className="rounded-xl bg-[#F8FAF9] border border-[#E5ECE8] p-6 text-center text-sm text-[#4B5563]">
                  Kelas <strong>{LABEL_META[activeTab]?.display || activeTab}</strong> tidak memiliki baris yang cocok pada filter kata kunci atau panjang teks saat ini.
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
                          className="min-h-[40px] sm:min-h-0 px-2 sm:px-0 text-xs font-bold text-[#0F3D22] hover:underline inline-flex items-center gap-1"
                        >
                          <DownloadSimple size={14} aria-hidden="true" />
                          Unduh Word Cloud
                        </a>
                      )}
                    </div>
                    <div className="relative rounded-xl border border-[#E5ECE8] bg-white p-2 overflow-hidden min-h-[200px] sm:min-h-[220px] flex items-center justify-center">
                      {wcLoading && (
                        <div className="absolute inset-0 bg-white/80 flex items-center justify-center gap-2 text-xs font-semibold text-[#4B5563]">
                          <SpinnerGap size={16} className="animate-spin text-[#1F6B3B]" aria-hidden="true" />
                          <span>Membuat Word Cloud...</span>
                        </div>
                      )}
                      {wcUrl && (
                        <img
                          ref={wcImgRef}
                          key={wcUrl}
                          src={wcUrl}
                          onLoad={() => setWcLoading(false)}
                          onError={() => setWcLoading(false)}
                          alt={`Word Cloud untuk kelas ${LABEL_META[activeTab]?.display || activeTab}`}
                          width={900}
                          height={440}
                          className="w-full h-auto rounded-lg"
                        />
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-6 min-w-0">
                    <div className="text-xs font-bold text-[#4B5563] mb-2">
                      Top {topN} N-Gram ({LABEL_META[activeTab]?.display})
                    </div>
                    {activeNgrams.length === 0 ? (
                      <div className="rounded-xl bg-[#F8FAF9] border border-[#E5ECE8] p-6 text-xs text-[#4B5563]">
                        Tidak cukup kosakata pada subset terfilter untuk membentuk grafik N-Gram.
                      </div>
                    ) : (
                      <div className="h-[340px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={activeNgrams}
                            layout="vertical"
                            margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F0" horizontal={false} />
                            <XAxis type="number" tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                            <YAxis
                              dataKey="term"
                              type="category"
                              width={96}
                              tick={{ fill: "#111827", fontSize: 11, fontWeight: 600 }}
                              tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}...` : v)}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip contentStyle={{ backgroundColor: "#111827", border: "none", borderRadius: 10, color: "#fff", fontSize: 12 }} />
                            <Bar dataKey="count" name="Frekuensi" fill={LABEL_META[activeTab]?.bar || "#1F6B3B"} radius={[0, 6, 6, 0]} maxBarSize={18} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </PageTransition>
  );
}
