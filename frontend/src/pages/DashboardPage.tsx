import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Plus,
} from "@phosphor-icons/react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../lib/api";
import type { OverviewResponse } from "../lib/types";
import {
  CountUpNumber,
  ErrorStateCard,
  LABEL_META,
  LABEL_ORDER,
  PageTransition,
  SkeletonCard,
} from "../components/MotionPrimitives";

function formatTimer(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(2).padStart(5, "0")}`;
}

function HalfDonutGauge({
  sehat,
  beresiko,
  stunting,
}: {
  sehat: number;
  beresiko: number;
  stunting: number;
}) {
  const total = sehat + beresiko + stunting || 1;
  const r = 82;
  const halfCirc = Math.PI * r;
  const sLen = (sehat / total) * halfCirc;
  const bLen = (beresiko / total) * halfCirc;
  const stLen = (stunting / total) * halfCirc;
  const stuntingPct = (stunting / total) * 100;

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 220 128" className="w-full max-w-[240px] overflow-visible" role="img" aria-label={`Proporsi kelas stunting ${stuntingPct.toFixed(1)} persen`}>
        <defs>
          <pattern id="gaugeHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="#E5ECE8" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="#6B7D72" strokeWidth="3" />
          </pattern>
        </defs>
        <path
          d="M 28 110 A 82 82 0 0 1 192 110"
          fill="none"
          stroke="#E5ECE8"
          strokeWidth="22"
          strokeLinecap="round"
        />
        {/* Sehat */}
        <motion.path
          d="M 28 110 A 82 82 0 0 1 192 110"
          fill="none"
          stroke="#2E9E5B"
          strokeWidth="22"
          strokeDasharray={`${sLen} ${halfCirc * 2}`}
          strokeDashoffset={0}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        />
        {/* Beresiko */}
        <path
          d="M 28 110 A 82 82 0 0 1 192 110"
          fill="none"
          stroke="#14532D"
          strokeWidth="22"
          strokeDasharray={`${bLen} ${halfCirc * 2}`}
          strokeDashoffset={-sLen}
        />
        {/* Stunting (hatched) */}
        <path
          d="M 28 110 A 82 82 0 0 1 192 110"
          fill="none"
          stroke="url(#gaugeHatch)"
          strokeWidth="22"
          strokeDasharray={`${stLen} ${halfCirc * 2}`}
          strokeDashoffset={-(sLen + bLen)}
        />
        <text x="110" y="92" textAnchor="middle" className="fill-[#111827] font-extrabold text-[28px] tabular-nums">
          {stuntingPct.toFixed(1)}%
        </text>
        <text x="110" y="112" textAnchor="middle" className="fill-[#4B5563] text-[11px] font-semibold">
          Kelas Stunting
        </text>
      </svg>

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-[#374151] mt-2 font-medium">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#2E9E5B]" aria-hidden="true" />
          Sehat ({((sehat / total) * 100).toFixed(1)}%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#14532D]" aria-hidden="true" />
          Beresiko ({((beresiko / total) * 100).toFixed(1)}%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#85948B]" aria-hidden="true" />
          Stunting ({stuntingPct.toFixed(1)}%)
        </span>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [err, setErr] = useState("");
  const [chartMode, setChartMode] = useState<"label" | "sumber">("label");

  const load = async () => {
    setErr("");
    try {
      setData(await api.getOverview());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat dashboard.");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const barData = useMemo(() => {
    if (!data) return [];
    const ds = data.dataset_summary;
    if (chartMode === "sumber") {
      return Object.entries(ds.source_counts)
        .sort((a, b) => b[1] - a[1])
        .map(([src, count], idx) => ({
          name: src
            .replace(".kemkes.go.id", "")
            .replace(".go.id", "")
            .replace(".org", "")
            .replace(".int", ""),
          fullName: src,
          count,
          solid: idx < 2,
          color: idx === 0 ? "#14532D" : "#2E9E5B",
        }));
    }
    return LABEL_ORDER.map((cls, idx) => ({
      name: LABEL_META[cls].display,
      fullName: LABEL_META[cls].display,
      count: ds.label_counts[cls] ?? 0,
      solid: idx < 2,
      color: idx === 0 ? "#14532D" : "#2E9E5B",
    }));
  }, [data, chartMode]);

  if (err) return <ErrorStateCard message={err} onRetry={() => void load()} />;
  if (!data) {
    return (
      <div className="space-y-5">
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((k) => (
            <SkeletonCard key={k} />
          ))}
        </div>
        <div className="grid xl:grid-cols-12 gap-4">
          <SkeletonCard className="xl:col-span-6 h-72" />
          <SkeletonCard className="xl:col-span-3 h-72" />
          <SkeletonCard className="xl:col-span-3 h-72" />
        </div>
      </div>
    );
  }

  const ds = data.dataset_summary;
  const svm = data.models.svm_linear.metrics_80_20;
  const nb = data.models.naive_bayes.metrics_80_20;
  const cvSvm = data.cross_validation.svm_linear;
  const cvNb = data.cross_validation.naive_bayes;
  const summ = data.summary;
  const speedup = nb.train_time_sec > 0 ? svm.train_time_sec / nb.train_time_sec : 0;

  const kpis = [
    {
      title: "Total Data",
      value: ds.total_rows,
      pill: `${ds.unique_articles} artikel`,
      sub: `rata-rata ${Math.round(ds.avg_text_len)} karakter`,
      featured: true,
      targetUrl: "/eksplorasi",
    },
    {
      title: "Stunting",
      value: ds.label_counts.stunting ?? 0,
      pill: `${(ds.label_pct.stunting ?? 0).toFixed(1)}%`,
      sub: "kelas minoritas",
      featured: false,
      targetUrl: "/eksplorasi?label=stunting",
    },
    {
      title: "Beresiko Stunting",
      value: ds.label_counts["beresiko stunting"] ?? 0,
      pill: `${(ds.label_pct["beresiko stunting"] ?? 0).toFixed(1)}%`,
      sub: "kelas dominan",
      featured: false,
      targetUrl: "/eksplorasi?label=beresiko%20stunting",
    },
    {
      title: "Sehat",
      value: ds.label_counts.sehat ?? 0,
      pill: `${(ds.label_pct.sehat ?? 0).toFixed(1)}%`,
      sub: "kelas penyeimbang",
      featured: false,
      targetUrl: "/eksplorasi?label=sehat",
    },
  ];

  return (
    <PageTransition>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[1.95rem] font-extrabold tracking-tight text-[#111827]">
              Dashboard
            </h1>
            <p className="text-sm text-[#4B5563] mt-0.5">
              Ringkasan distribusi 5.290 data, metrik evaluasi Naive Bayes vs SVM Linear, dan efisiensi waktu pelatihan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => navigate("/prediksi")}
              className="w-full sm:w-auto min-h-[44px] px-4 rounded-[10px] bg-[#1F6B3B] hover:bg-[#0F3D22] text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus size={16} weight="bold" aria-hidden="true" />
              <span>Prediksi Teks</span>
            </button>
          </div>
        </div>

        {/* Row 1: 4 KPI Cards (Donezo Style with Stagger Motion) */}
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {kpis.map((kpi, idx) => (
            <motion.div
              key={kpi.title}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: idx * 0.055, ease: [0.16, 1, 0.3, 1] }}
              className={`min-w-0 rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 ${
                kpi.featured
                  ? "bg-gradient-to-br from-[#1F6B3B] to-[#0F3D22] text-white shadow-[0_8px_22px_rgba(15,61,34,0.22)]"
                  : "bg-white border border-[#D5DDD8] hover:border-[#B4C7BC] hover:shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className={`text-sm font-semibold ${kpi.featured ? "text-[#E6F5EC]" : "text-[#4B5563]"}`}>
                  {kpi.title}
                </span>
                <button
                  type="button"
                  onClick={() => navigate(kpi.targetUrl)}
                  aria-label={`Buka Eksplorasi Data untuk ${kpi.title}`}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                    kpi.featured
                      ? "bg-white text-[#0F3D22] hover:bg-[#E6F5EC]"
                      : "bg-white border border-[#D5DDD8] text-[#111827] hover:border-[#0F3D22] hover:bg-[#F1F7F3]"
                  }`}
                >
                  <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
                </button>
              </div>
              <div className={`text-3xl sm:text-[2.15rem] font-extrabold tracking-tight my-1 ${kpi.featured ? "text-white" : "text-[#111827]"}`}>
                <CountUpNumber value={kpi.value} />
              </div>
              <div className={`flex items-center flex-wrap gap-2 text-xs mt-2 ${kpi.featured ? "text-[#E6F5EC]" : "text-[#4B5563]"}`}>
                <span
                  className={`px-2 py-0.5 rounded-[6px] font-bold ${
                    kpi.featured
                      ? "bg-white/15 text-white border border-white/30"
                      : "bg-[#E6F5EC] text-[#0F3D22] border border-[#B7DEC5]"
                  }`}
                >
                  {kpi.pill}
                </span>
                <span>{kpi.sub}</span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Row 2: Hatched Analytics | Best Model | Top Articles (1-col phone -> 2-col tablet -> 12-col desktop) */}
        <div className="grid md:grid-cols-2 xl:grid-cols-12 gap-4">
          <div className="min-w-0 md:col-span-2 xl:col-span-6 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-[#111827]">
                  Distribusi potongan teks berdasarkan {chartMode === "label" ? "label" : "sumber"}
                </h2>
                <p className="text-xs text-[#4B5563]">
                  Kategori utama ditampilkan solid; kategori lain berpola garis sebagai pembanding.
                </p>
              </div>
              <div className="inline-flex p-1 rounded-[10px] bg-[#F4F6F5] border border-[#D5DDD8]" role="tablist" aria-label="Mode distribusi">
                {(["label", "sumber"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={chartMode === m}
                    onClick={() => setChartMode(m)}
                    className={`relative min-h-[40px] sm:min-h-[34px] px-3.5 sm:px-3 py-1.5 text-xs font-bold rounded-[8px] transition-colors ${
                      chartMode === m ? "text-[#0F3D22]" : "text-[#4B5563] hover:text-[#111827]"
                    }`}
                  >
                    {chartMode === m && (
                      <motion.span
                        layoutId="dash-mode-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-white rounded-[8px] shadow-xs border border-[#D5DDD8]"
                      />
                    )}
                    <span className="relative z-10 capitalize">{m}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[250px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 14, right: 8, left: 0, bottom: 4 }}>
                  <defs>
                    <pattern id="hatchedBar" width="9" height="9" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                      <rect width="9" height="9" fill="#F1F5F3" />
                      <line x1="0" y1="0" x2="0" y2="9" stroke="#85948B" strokeWidth="3" />
                    </pattern>
                  </defs>
                  <XAxis dataKey="name" interval={0} tick={{ fill: "#4B5563", fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis width={44} tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "#F1F7F3" }}
                    contentStyle={{
                      backgroundColor: "#111827",
                      border: "none",
                      borderRadius: "10px",
                      color: "#FFFFFF",
                      fontSize: "12px",
                    }}
                    labelFormatter={(_lbl, payload) => payload?.[0]?.payload?.fullName || _lbl}
                    formatter={(val: number) => [`${val.toLocaleString("id-ID")} potongan`, "Jumlah"]}
                  />
                  <Bar dataKey="count" radius={[12, 12, 4, 4]} maxBarSize={58}>
                    {barData.map((entry, i) => (
                      <Cell
                        key={i}
                        fill={entry.solid ? entry.color : "url(#hatchedBar)"}
                        stroke={entry.solid ? entry.color : "#85948B"}
                        strokeWidth={1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="min-w-0 md:col-span-1 xl:col-span-3 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-bold text-[#111827] mb-2">Model Terbaik (5-Fold CV)</h2>
              <div className="text-2xl font-extrabold text-[#0F3D22] mb-1">{summ.best_model_name}</div>
              <p className="text-xs text-[#4B5563] leading-relaxed mb-4">
                Unggul <strong className="text-[#111827]">+{(summ.cv_f1_macro_diff * 100).toFixed(2)} poin</strong> pada 5-Fold CV F1-Macro dibanding pembanding.
              </p>
              <div className="rounded-xl bg-[#F8FAF9] border border-[#E5ECE8] p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">CV F1-Macro</span>
                  <strong className="text-[#111827] tabular-nums">{cvSvm.f1_macro_mean.toFixed(4)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">Accuracy (80:20)</span>
                  <strong className="text-[#111827] tabular-nums">{svm.accuracy.toFixed(4)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4B5563]">Kelas Tersulit</span>
                  <strong className="text-[#991B1B]">
                    {LABEL_META[summ.hardest_class_best_model]?.display || summ.hardest_class_best_model}
                  </strong>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/model")}
              className="mt-4 w-full min-h-[44px] rounded-[10px] bg-[#1F6B3B] hover:bg-[#0F3D22] text-white font-bold text-sm transition-colors"
            >
              Bandingkan Model
            </button>
          </div>

          <div className="min-w-0 md:col-span-1 xl:col-span-3 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-bold text-[#111827]">Artikel Terbanyak</h2>
              <button
                type="button"
                onClick={() => navigate("/eksplorasi")}
                className="text-xs font-bold text-[#0F3D22] hover:underline px-2 py-1"
              >
                Lihat Semua
              </button>
            </div>
            <div className="divide-y divide-[#EEF2F0] flex-1">
              {ds.top_articles.slice(0, 5).map((art, i) => (
                <div key={i} className="py-2.5 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#E6F5EC] text-[#0F3D22] font-extrabold text-xs flex items-center justify-center shrink-0">
                    {i + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#111827] truncate" title={art.judul}>
                      {art.judul}
                    </div>
                    <div className="text-[0.72rem] text-[#4B5563] truncate">
                      {art.sumber} · <strong className="text-[#111827]">{art.jumlah_potongan} potongan</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Row 3: Model Performance | Semi-Circle Gauge | Dark Training Time Card */}
        <div className="grid md:grid-cols-2 xl:grid-cols-12 gap-4">
          <div className="min-w-0 md:col-span-2 xl:col-span-5 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-bold text-[#111827]">Performa Model (Split 80:20)</h2>
                <button
                  type="button"
                  onClick={() => navigate("/model")}
                  className="text-xs font-bold text-[#0F3D22] hover:underline px-2 py-1"
                >
                  Detail Evaluasi
                </button>
              </div>

              <div className="space-y-2.5 mb-3">
                {[
                  {
                    abbr: "SV",
                    bg: "#0F3D22",
                    name: "SVM (Linear Kernel)",
                    sub: `Acc ${svm.accuracy.toFixed(4)} · F1 ${svm.f1_macro.toFixed(4)} · CV ${cvSvm.f1_macro_mean.toFixed(4)}`,
                    badge: "Terbaik",
                    badgeCls: "bg-[#E6F5EC] text-[#14532D]",
                  },
                  {
                    abbr: "NB",
                    bg: "#1F6B3B",
                    name: "Naive Bayes (MultinomialNB)",
                    sub: `Acc ${nb.accuracy.toFixed(4)} · F1 ${nb.f1_macro.toFixed(4)} · CV ${cvNb.f1_macro_mean.toFixed(4)}`,
                    badge: "Pembanding",
                    badgeCls: "bg-[#FEF3C7] text-[#92400E]",
                  },
                ].map((m) => (
                  <div
                    key={m.abbr}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAF9] border border-[#E5ECE8]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-lg text-white font-extrabold text-xs flex items-center justify-center shrink-0"
                        style={{ backgroundColor: m.bg }}
                      >
                        {m.abbr}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#111827] truncate">{m.name}</div>
                        <div className="text-xs text-[#4B5563] tabular-nums truncate">{m.sub}</div>
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold shrink-0 ${m.badgeCls}`}>
                      {m.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[#F4F6F5] border border-[#E5ECE8] p-3 text-xs text-[#374151] leading-relaxed">
              <strong>Group Split per artikel:</strong> F1-Macro SVM{" "}
              <strong>{data.group_split.holdout_svm_f1.toFixed(4)}</strong> vs Naive Bayes{" "}
              <strong>{data.group_split.holdout_nb_f1.toFixed(4)}</strong>. Salah prediksi SVM pada uji 80:20:{" "}
              <strong>{summ.total_errors_svm}</strong> dari {summ.total_test_rows} data.
            </div>
          </div>

          <div className="min-w-0 md:col-span-1 xl:col-span-4 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
            <h2 className="text-base font-bold text-[#111827] mb-2">Proporsi Kelas Stunting</h2>
            <HalfDonutGauge
              sehat={ds.label_counts.sehat ?? 0}
              beresiko={ds.label_counts["beresiko stunting"] ?? 0}
              stunting={ds.label_counts.stunting ?? 0}
            />
          </div>

          <div className="min-w-0 md:col-span-1 xl:col-span-3 dark-wave-panel rounded-2xl p-4 sm:p-5 text-white flex flex-col justify-between min-h-[250px]">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-bold">Waktu Latih</h2>
                <span className="text-xs font-bold bg-white/15 px-2.5 py-0.5 rounded-md">Split 80:20</span>
              </div>
              <div className="text-xs text-[#C7F0D6]">SVM Linear (Kernel Linear)</div>
              <div className="text-3xl font-extrabold tabular-nums tracking-wide my-1.5">
                {formatTimer(svm.train_time_sec)}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-4">
                <div className="rounded-lg bg-white/10 p-2.5">
                  <div className="text-[0.7rem] text-[#D6EAE0]">Latih NB</div>
                  <div className="text-sm font-bold text-[#C7F0D6] tabular-nums">
                    {formatTimer(nb.train_time_sec)}
                  </div>
                </div>
                <div className="rounded-lg bg-white/10 p-2.5">
                  <div className="text-[0.7rem] text-[#D6EAE0]">Prediksi SVM / NB</div>
                  <div className="text-xs font-bold tabular-nums mt-0.5">
                    {svm.pred_time_sec.toFixed(2)}s / {nb.pred_time_sec.toFixed(4)}s
                  </div>
                </div>
              </div>
            </div>
            <div className="text-xs text-[#E6F5EC] border-t border-white/15 pt-3 mt-4">
              Naive Bayes sekitar <strong>{Math.round(speedup).toLocaleString("id-ID")} kali</strong> lebih cepat dilatih dibanding SVM Linear.
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
