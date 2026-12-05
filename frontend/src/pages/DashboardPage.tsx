import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowUpRight, Plus } from "@phosphor-icons/react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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
import {
  Badge,
  Button,
  FeaturePageHeader,
  GlassCard,
  GlassEmeraldCard,
} from "../components/ui/primitives";

function formatTimer(sec: number): string {
  const s = Math.max(0, sec);
  if (s >= 1) {
    const mins = Math.floor(s / 60);
    const rem = s - mins * 60;
    return `${String(mins).padStart(2, "0")}:${rem.toFixed(2).padStart(5, "0")} s`;
  }
  return `${(s * 1000).toFixed(2)} ms`;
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
  const cx = 110;
  const cy = 104;
  const arcLen = Math.PI * r;

  const segs = [
    { key: "sehat", val: sehat, color: "#2E9E5B", label: "Sehat" },
    { key: "beresiko", val: beresiko, color: "#D97706", label: "Beresiko" },
    { key: "stunting", val: stunting, color: "#DC2626", label: "Stunting" },
  ];

  let offset = 0;
  const stuntingPct = (stunting / total) * 100;

  return (
    <div className="flex flex-col items-center justify-center">
      <svg
        viewBox="0 0 220 128"
        className="w-full max-w-[236px] overflow-visible"
        role="img"
        aria-label={`Proporsi kelas stunting ${stuntingPct.toFixed(1)} persen`}
      >
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="rgba(15,61,34,0.08)"
          strokeWidth="22"
          strokeLinecap="round"
        />
        {segs.map((seg) => {
          const len = (seg.val / total) * arcLen;
          const dashArray = `${Math.max(0, len - 3)} ${arcLen}`;
          const dashOffset = -offset;
          offset += len;
          return (
            <motion.path
              key={seg.key}
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke={seg.color}
              strokeWidth="22"
              strokeDasharray={dashArray}
              strokeDashoffset={dashOffset}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            />
          );
        })}
        <text x={cx} y={cy - 18} textAnchor="middle" className="fill-zinc-950 font-extrabold text-[27px] font-mono-num">
          {stuntingPct.toFixed(1)}%
        </text>
        <text x={cx} y={cy + 2} textAnchor="middle" className="fill-zinc-500 font-semibold text-[11px]">
          Stunting
        </text>
      </svg>

      <div className="flex flex-wrap items-center justify-center gap-3 mt-1 text-xs font-semibold text-zinc-700">
        {segs.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
            <span>{s.label}</span>
            <span className="font-mono-num text-zinc-500">
              {((s.val / total) * 100).toFixed(1)}%
            </span>
          </span>
        ))}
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
          gradId: idx === 0 ? "dashBarDark" : "dashBarBright",
        }));
    }
    return LABEL_ORDER.map((cls, idx) => ({
      name: LABEL_META[cls].display,
      fullName: LABEL_META[cls].display,
      count: ds.label_counts[cls] ?? 0,
      solid: idx < 2,
      gradId: idx === 0 ? "dashBarDark" : "dashBarBright",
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
        <div className="grid md:grid-cols-2 xl:grid-cols-12 gap-4">
          <SkeletonCard className="md:col-span-2 xl:col-span-6 h-72" />
          <SkeletonCard className="md:col-span-1 xl:col-span-3 h-72" />
          <SkeletonCard className="md:col-span-1 xl:col-span-3 h-72" />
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
      sub: `${Math.round(ds.avg_text_len)} kar/teks`,
      featured: true,
      targetUrl: "/eksplorasi",
    },
    {
      title: "Stunting",
      value: ds.label_counts.stunting ?? 0,
      pill: `${(ds.label_pct.stunting ?? 0).toFixed(1)}%`,
      sub: "Minoritas",
      featured: false,
      targetUrl: "/eksplorasi?label=stunting",
    },
    {
      title: "Beresiko Stunting",
      value: ds.label_counts["beresiko stunting"] ?? 0,
      pill: `${(ds.label_pct["beresiko stunting"] ?? 0).toFixed(1)}%`,
      sub: "Dominan",
      featured: false,
      targetUrl: "/eksplorasi?label=beresiko%20stunting",
    },
    {
      title: "Sehat",
      value: ds.label_counts.sehat ?? 0,
      pill: `${(ds.label_pct.sehat ?? 0).toFixed(1)}%`,
      sub: "Penyeimbang",
      featured: false,
      targetUrl: "/eksplorasi?label=sehat",
    },
  ];

  return (
    <PageTransition>
      <div className="space-y-5">
        <FeaturePageHeader
          title="Dashboard"
          badge={<Badge variant="emerald" className="font-mono-num">5.290 data · 3 kelas</Badge>}
          action={
            <Button variant="primary" size="md" onClick={() => navigate("/prediksi")} className="w-full sm:w-auto">
              <Plus size={16} weight="bold" aria-hidden="true" />
              <span>Prediksi Teks</span>
            </Button>
          }
        />

        {/* Row 1: 4 Glassy KPI Cards */}
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {kpis.map((kpi, idx) => (
            <motion.div
              key={kpi.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="min-w-0"
            >
              {kpi.featured ? (
                <GlassEmeraldCard interactive className="h-full p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-sm font-semibold text-[#C7F0D6]">{kpi.title}</span>
                    <button
                      type="button"
                      onClick={() => navigate(kpi.targetUrl)}
                      aria-label={`Buka detail ${kpi.title}`}
                      className="w-9 h-9 rounded-full flex items-center justify-center bg-white/15 hover:bg-white/25 text-white transition-all hover:scale-105"
                    >
                      <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="font-mono-num text-3xl sm:text-[2.1rem] font-extrabold leading-none my-1.5 text-white">
                    <CountUpNumber value={kpi.value} />
                  </div>
                  <div className="flex items-center gap-2 text-xs mt-2.5 text-[#D6F5E3]">
                    <span className="px-2 py-0.5 rounded-full font-bold bg-white/15 text-white font-mono-num">
                      {kpi.pill}
                    </span>
                    <span>{kpi.sub}</span>
                  </div>
                </GlassEmeraldCard>
              ) : (
                <GlassCard interactive className="h-full p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-sm font-semibold text-zinc-600">{kpi.title}</span>
                    <button
                      type="button"
                      onClick={() => navigate(kpi.targetUrl)}
                      aria-label={`Buka detail ${kpi.title}`}
                      className="w-9 h-9 rounded-full flex items-center justify-center bg-brand-50/90 hover:bg-brand-100 text-brand-900 border border-brand-500/20 transition-all hover:scale-105"
                    >
                      <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="font-mono-num text-3xl sm:text-[2.1rem] font-extrabold leading-none my-1.5 text-zinc-950">
                    <CountUpNumber value={kpi.value} />
                  </div>
                  <div className="flex items-center gap-2 text-xs mt-2.5 text-zinc-500">
                    <span className="px-2 py-0.5 rounded-full font-bold bg-brand-100 text-brand-900 font-mono-num">
                      {kpi.pill}
                    </span>
                    <span>{kpi.sub}</span>
                  </div>
                </GlassCard>
              )}
            </motion.div>
          ))}
        </div>

        {/* Row 2: Distribution Chart | Best Model | Top Articles */}
        <div className="grid md:grid-cols-2 xl:grid-cols-12 gap-4">
          <GlassCard className="md:col-span-2 xl:col-span-6 p-4 sm:p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-bold text-zinc-950">
                Distribusi {chartMode === "label" ? "Label" : "Sumber"}
              </h2>
              <div
                className="inline-flex p-1 rounded-full bg-emerald-950/[0.05] border border-emerald-950/[0.08]"
                role="tablist"
                aria-label="Mode distribusi"
              >
                {(["label", "sumber"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={chartMode === m}
                    onClick={() => setChartMode(m)}
                    className={`relative min-h-[38px] sm:min-h-[32px] px-3.5 text-xs font-bold rounded-full transition-colors ${
                      chartMode === m ? "text-brand-900" : "text-zinc-600 hover:text-zinc-950"
                    }`}
                  >
                    {chartMode === m && (
                      <motion.span
                        layoutId="dash-mode-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-white rounded-full shadow-xs border border-brand-500/25"
                      />
                    )}
                    <span className="relative z-10 capitalize">{m}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[250px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 12, right: 8, left: 0, bottom: 4 }}>
                  <defs>
                    <linearGradient id="dashBarDark" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1F6B3B" />
                      <stop offset="100%" stopColor="#0F3D22" />
                    </linearGradient>
                    <linearGradient id="dashBarBright" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4CC37D" />
                      <stop offset="100%" stopColor="#1F6B3B" />
                    </linearGradient>
                    <pattern id="hatchedBar" width="9" height="9" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                      <rect width="9" height="9" fill="#EEF6F1" />
                      <line x1="0" y1="0" x2="0" y2="9" stroke="#8FB89E" strokeWidth="2.5" />
                    </pattern>
                  </defs>
                  <XAxis dataKey="name" interval={0} tick={{ fill: "#475569", fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis width={44} tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "rgba(46,158,91,0.08)" }}
                    contentStyle={{
                      backgroundColor: "rgba(9, 36, 20, 0.94)",
                      border: "1px solid rgba(111,207,151,0.28)",
                      borderRadius: "12px",
                      color: "#FFFFFF",
                      fontSize: "12px",
                      backdropFilter: "blur(8px)",
                    }}
                    labelFormatter={(_lbl, payload) => payload?.[0]?.payload?.fullName || _lbl}
                    formatter={(val: number) => [`${val.toLocaleString("id-ID")} teks`, "Jumlah"]}
                  />
                  <Bar dataKey="count" radius={[12, 12, 4, 4]} maxBarSize={56}>
                    {barData.map((entry, i) => (
                      <Cell
                        key={i}
                        fill={entry.solid ? `url(#${entry.gradId})` : "url(#hatchedBar)"}
                        stroke={entry.solid ? "none" : "#8FB89E"}
                        strokeWidth={entry.solid ? 0 : 1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          <GlassCard interactive className="md:col-span-1 xl:col-span-3 p-4 sm:p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-bold text-zinc-950">Model Terbaik</h2>
                <Badge variant="emerald">5-Fold CV</Badge>
              </div>
              <div className="text-2xl font-extrabold text-brand-900 tracking-tight mb-1">
                {summ.best_model_name}
              </div>
              <div className="text-xs font-semibold text-brand-700 font-mono-num mb-4">
                +{(summ.cv_f1_macro_diff * 100).toFixed(2)} poin F1-Macro
              </div>
              <div className="rounded-2xl bg-brand-50/75 border border-brand-500/15 p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-600">CV F1-Macro</span>
                  <strong className="text-zinc-950 font-mono-num">{cvSvm.f1_macro_mean.toFixed(4)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-600">Accuracy 80:20</span>
                  <strong className="text-zinc-950 font-mono-num">{svm.accuracy.toFixed(4)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-600">Kelas Tersulit</span>
                  <strong className="text-rose-700">
                    {LABEL_META[summ.hardest_class_best_model]?.display || summ.hardest_class_best_model}
                  </strong>
                </div>
              </div>
            </div>
            <Button variant="primary" size="md" onClick={() => navigate("/model")} className="mt-4 w-full">
              Bandingkan Model
            </Button>
          </GlassCard>

          <GlassCard className="md:col-span-1 xl:col-span-3 p-4 sm:p-5 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-bold text-zinc-950">Artikel Terbanyak</h2>
              <button
                type="button"
                onClick={() => navigate("/eksplorasi")}
                className="text-xs font-bold text-brand-700 hover:text-brand-900 hover:underline px-2 py-1"
              >
                Semua
              </button>
            </div>
            <div className="divide-y divide-emerald-950/[0.06] flex-1">
              {ds.top_articles.slice(0, 5).map((art, i) => (
                <div key={i} className="py-2.5 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-brand-100/90 text-brand-900 font-mono-num font-bold text-xs flex items-center justify-center shrink-0">
                    {i + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-zinc-900 truncate" title={art.judul}>
                      {art.judul}
                    </div>
                    <div className="text-[0.71rem] text-zinc-500 truncate">
                      {art.sumber} · <strong className="text-zinc-800 font-mono-num">{art.jumlah_potongan}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>

        {/* Row 3: Model Performance | Semi-Circle Gauge | Luminous Emerald Training Card */}
        <div className="grid md:grid-cols-2 xl:grid-cols-12 gap-4">
          <GlassCard className="md:col-span-2 xl:col-span-5 p-4 sm:p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <h2 className="text-base font-bold text-zinc-950">Performa Model</h2>
                <button
                  type="button"
                  onClick={() => navigate("/model")}
                  className="text-xs font-bold text-brand-700 hover:text-brand-900 hover:underline px-2 py-1"
                >
                  Detail
                </button>
              </div>

              <div className="space-y-2.5 mb-3.5">
                {[
                  {
                    abbr: "SV",
                    bg: "from-brand-800 to-brand-950",
                    name: "SVM Linear",
                    sub: `Acc ${svm.accuracy.toFixed(4)} · F1 ${svm.f1_macro.toFixed(4)} · CV ${cvSvm.f1_macro_mean.toFixed(4)}`,
                    badge: "Unggul",
                    variant: "emerald" as const,
                  },
                  {
                    abbr: "NB",
                    bg: "from-brand-500 to-brand-700",
                    name: "Naive Bayes",
                    sub: `Acc ${nb.accuracy.toFixed(4)} · F1 ${nb.f1_macro.toFixed(4)} · CV ${cvNb.f1_macro_mean.toFixed(4)}`,
                    badge: "Pembanding",
                    variant: "amber" as const,
                  },
                ].map((m) => (
                  <div
                    key={m.abbr}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/75 border border-emerald-950/[0.07] hover:border-brand-500/35 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl bg-gradient-to-br ${m.bg} text-white font-mono-num font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
                      >
                        {m.abbr}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-zinc-950 truncate">{m.name}</div>
                        <div className="text-xs text-zinc-500 font-mono-num truncate">{m.sub}</div>
                      </div>
                    </div>
                    <Badge variant={m.variant}>{m.badge}</Badge>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-emerald-950/[0.07] text-xs font-mono-num">
              <Badge variant="subtle">
                Group Split: SVM {data.group_split.holdout_svm_f1.toFixed(4)} vs NB {data.group_split.holdout_nb_f1.toFixed(4)}
              </Badge>
              <Badge variant="subtle">
                Error SVM: {summ.total_errors_svm}/{summ.total_test_rows}
              </Badge>
            </div>
          </GlassCard>

          <GlassCard className="md:col-span-1 xl:col-span-4 p-4 sm:p-5 flex flex-col justify-between">
            <h2 className="text-base font-bold text-zinc-950 mb-2">Proporsi Kelas</h2>
            <HalfDonutGauge
              sehat={ds.label_counts.sehat ?? 0}
              beresiko={ds.label_counts["beresiko stunting"] ?? 0}
              stunting={ds.label_counts.stunting ?? 0}
            />
          </GlassCard>

          <GlassEmeraldCard interactive className="md:col-span-1 xl:col-span-3 p-4 sm:p-5 flex flex-col justify-between min-h-[250px]">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-bold text-white">Waktu Latih</h2>
                <Badge variant="dark">80:20</Badge>
              </div>
              <div className="text-xs text-[#C7F0D6]">SVM Linear</div>
              <div className="font-mono-num text-3xl font-extrabold tracking-tight my-1.5 text-white">
                {formatTimer(svm.train_time_sec)}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-4">
                <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 p-2.5">
                  <div className="text-[0.68rem] text-[#C7F0D6]">Naive Bayes</div>
                  <div className="text-sm font-bold text-white font-mono-num mt-0.5">
                    {formatTimer(nb.train_time_sec)}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 p-2.5">
                  <div className="text-[0.68rem] text-[#C7F0D6]">Inferensi</div>
                  <div className="text-xs font-bold text-white font-mono-num mt-1">
                    {svm.pred_time_sec.toFixed(2)}s / {nb.pred_time_sec.toFixed(4)}s
                  </div>
                </div>
              </div>
            </div>
            <div className="text-xs text-[#D6F5E3] border-t border-white/15 pt-3 mt-4 font-mono-num">
              NB ~<strong>{Math.round(speedup).toLocaleString("id-ID")}x</strong> lebih cepat
            </div>
          </GlassEmeraldCard>
        </div>
      </div>
    </PageTransition>
  );
}
