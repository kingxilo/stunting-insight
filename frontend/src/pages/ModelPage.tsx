import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { DownloadSimple } from "@phosphor-icons/react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../lib/api";
import type { ModelFullResponse } from "../lib/types";
import {
  ErrorStateCard,
  LABEL_META,
  LABEL_ORDER,
  LabelBadge,
  PageTransition,
  SkeletonCard,
} from "../components/MotionPrimitives";
import { Badge, FeaturePageHeader, GlassCard } from "../components/ui/primitives";

const GLASS_TOOLTIP_STYLE = {
  backgroundColor: "rgba(9, 36, 20, 0.94)",
  border: "1px solid rgba(76, 195, 125, 0.28)",
  borderRadius: 12,
  color: "#FFFFFF",
  fontSize: 12,
  boxShadow: "0 12px 28px -8px rgba(7, 30, 17, 0.45)",
  backdropFilter: "blur(10px)",
};

function ConfusionMatrixCard({
  title,
  matrix,
  classes,
  asPercent,
}: {
  title: string;
  matrix: number[][];
  classes: string[];
  asPercent: boolean;
}) {
  const maxVal = Math.max(1, ...matrix.flat());
  return (
    <div className="min-w-0 rounded-2xl bg-white/65 border border-emerald-950/[0.08] p-4 overflow-x-auto">
      <div className="text-sm font-bold text-zinc-950 mb-3">{title}</div>
      <table className="w-full text-xs border-separate border-spacing-1.5 min-w-[340px]">
        <thead>
          <tr className="text-zinc-500">
            <th className="text-left p-1.5 font-bold">Aktual \ Prediksi</th>
            {classes.map((c) => (
              <th key={c} className="text-center p-1.5 font-bold">
                {LABEL_META[c]?.display || c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, ri) => {
            const rowSum = row.reduce((a, b) => a + b, 0) || 1;
            return (
              <tr key={classes[ri]}>
                <td className="p-1.5 font-bold text-zinc-950 whitespace-nowrap">
                  {LABEL_META[classes[ri]]?.display || classes[ri]}
                </td>
                {row.map((val, ci) => {
                  const pct = (val / rowSum) * 100;
                  const intensity = asPercent ? pct / 100 : val / maxVal;
                  const bg =
                    intensity > 0.65
                      ? "#0F3D22"
                      : intensity > 0.35
                        ? "#2E9E5B"
                        : intensity > 0.12
                          ? "#C6E6D2"
                          : "rgba(255, 255, 255, 0.9)";
                  const fg = intensity > 0.35 ? "#FFFFFF" : "#111827";
                  return (
                    <td
                      key={ci}
                      className="text-center py-3 px-2 rounded-xl font-extrabold font-mono-num border border-emerald-950/[0.07] transition-colors"
                      style={{ backgroundColor: bg, color: fg }}
                    >
                      {asPercent ? `${pct.toFixed(1)}%` : val.toLocaleString("id-ID")}
                      {asPercent && <div className="text-[0.68rem] opacity-85 font-semibold">({val})</div>}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function ModelPage() {
  const [data, setData] = useState<ModelFullResponse | null>(null);
  const [err, setErr] = useState("");
  const [cmPercent, setCmPercent] = useState(false);
  const [reportModel, setReportModel] = useState<"svm_linear" | "naive_bayes">("svm_linear");
  const [valTab, setValTab] = useState<"cv" | "split" | "group">("cv");
  const [errModel, setErrModel] = useState<"svm" | "nb">("svm");
  const [errActual, setErrActual] = useState("Semua");
  const [errPred, setErrPred] = useState("Semua");
  const [featModel, setFeatModel] = useState<"svm_linear" | "naive_bayes">("svm_linear");
  const [featClass, setFeatClass] = useState<string>("stunting");

  const load = async () => {
    setErr("");
    try {
      setData(await api.getModelFull());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat data perbandingan model.");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filteredErrors = useMemo(() => {
    if (!data) return [];
    return data.error_analysis
      .filter((r) => (errModel === "svm" ? r.salah_svm : r.salah_nb))
      .filter((r) => (errActual === "Semua" ? true : r.aktual === errActual))
      .filter((r) => {
        if (errPred === "Semua") return true;
        const p = errModel === "svm" ? r.prediksi_svm : r.prediksi_nb;
        return p === errPred;
      });
  }, [data, errModel, errActual, errPred]);

  if (err) return <ErrorStateCard message={err} onRetry={() => void load()} />;
  if (!data) {
    return (
      <div className="space-y-4">
        <SkeletonCard className="h-14" />
        <SkeletonCard className="h-72" />
        <SkeletonCard className="h-64" />
      </div>
    );
  }

  const nb = data.models.naive_bayes.metrics_80_20;
  const svm = data.models.svm_linear.metrics_80_20;
  const cvNb = data.cross_validation.naive_bayes;
  const cvSvm = data.cross_validation.svm_linear;
  const gs = data.group_split;

  const groupedComp = [
    { metrik: "Accuracy", nb: nb.accuracy, svm: svm.accuracy },
    { metrik: "Precision", nb: nb.precision_macro, svm: svm.precision_macro },
    { metrik: "Recall", nb: nb.recall_macro, svm: svm.recall_macro },
    { metrik: "F1-Macro", nb: nb.f1_macro, svm: svm.f1_macro },
    { metrik: "CV Acc", nb: cvNb.accuracy_mean, svm: cvSvm.accuracy_mean },
    { metrik: "CV F1", nb: cvNb.f1_macro_mean, svm: cvSvm.f1_macro_mean },
  ];

  const cvFoldData = cvNb.f1_macro_folds.map((v, i) => ({
    fold: `Fold ${i + 1}`,
    nb_f1: v,
    svm_f1: cvSvm.f1_macro_folds[i],
    nb_acc: cvNb.accuracy_folds[i],
    svm_acc: cvSvm.accuracy_folds[i],
  }));

  const splitGrouped = ["80:20", "70:30", "60:40"].map((sp) => {
    const nbRow = data.split_scenarios.find((r) => r.split === sp && r.algoritma === "Naive Bayes");
    const svmRow = data.split_scenarios.find((r) => r.split === sp && r.algoritma === "SVM Linear");
    return { split: sp, nb: nbRow?.f1_macro ?? 0, svm: svmRow?.f1_macro ?? 0 };
  });

  const groupComp = [
    { skenario: "Standard 80:20", nb: nb.f1_macro, svm: svm.f1_macro },
    { skenario: "Group Holdout", nb: gs.holdout.naive_bayes.f1_macro, svm: gs.holdout.svm_linear.f1_macro },
    { skenario: "5-Fold CV", nb: cvNb.f1_macro_mean, svm: cvSvm.f1_macro_mean },
    { skenario: "5-Fold Group CV", nb: gs.cv_5fold.naive_bayes.f1_macro_mean, svm: gs.cv_5fold.svm_linear.f1_macro_mean },
  ];

  const activeReport = reportModel === "svm_linear" ? svm : nb;
  const topFeatData = (data.top_features[featModel][featClass] || []).slice(0, 15);

  const cellHighlight = (win: boolean) =>
    win ? "bg-brand-100/80 text-brand-900 font-extrabold" : "text-zinc-800";

  return (
    <PageTransition>
      <div className="space-y-5">
        <FeaturePageHeader
          title="Perbandingan Model"
          badge={<Badge variant="emerald">Terbaik: {data.summary.best_model_name}</Badge>}
          action={
            <a
              href="/api/model/export-zip"
              download="hasil_nb_svm_stunting.zip"
              className="w-full sm:w-auto min-h-[44px] px-5 rounded-full emerald-btn-glow text-white font-bold text-xs inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
            >
              <DownloadSimple size={16} weight="bold" aria-hidden="true" />
              <span>Ekspor ZIP 300 DPI</span>
            </a>
          }
        />

        {/* 1. Main Comparison Table + Chart */}
        <GlassCard className="p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[0.95rem] font-extrabold text-zinc-950">Ringkasan Metrik</h2>
            <Badge variant="subtle">Split 80:20 &amp; 5-Fold CV</Badge>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-emerald-950/[0.08] bg-white/60">
            <table className="w-full text-xs sm:text-sm border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-emerald-950/[0.08] text-zinc-500 text-left bg-white/70">
                  <th className="py-2.5 px-3.5 font-bold">Algoritma</th>
                  <th className="py-2.5 px-3 font-bold text-right">Accuracy</th>
                  <th className="py-2.5 px-3 font-bold text-right">Precision</th>
                  <th className="py-2.5 px-3 font-bold text-right">Recall</th>
                  <th className="py-2.5 px-3 font-bold text-right">F1-Macro</th>
                  <th className="py-2.5 px-3 font-bold text-right">CV F1 (5-Fold)</th>
                  <th className="py-2.5 px-3 font-bold text-right">Latih (dtk)</th>
                  <th className="py-2.5 px-3 font-bold text-right">Prediksi (dtk)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-950/[0.06] font-mono-num">
                <tr className="hover:bg-brand-50/40 transition-colors">
                  <td className="py-3 px-3.5 font-sans font-bold text-zinc-950">Naive Bayes (MultinomialNB)</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(nb.accuracy >= svm.accuracy)}`}>{nb.accuracy.toFixed(4)}</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(nb.precision_macro >= svm.precision_macro)}`}>{nb.precision_macro.toFixed(4)}</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(nb.recall_macro >= svm.recall_macro)}`}>{nb.recall_macro.toFixed(4)}</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(nb.f1_macro >= svm.f1_macro)}`}>{nb.f1_macro.toFixed(4)}</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(cvNb.f1_macro_mean >= cvSvm.f1_macro_mean)}`}>
                    {cvNb.f1_macro_mean.toFixed(4)} +/- {cvNb.f1_macro_std.toFixed(4)}
                  </td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(nb.train_time_sec <= svm.train_time_sec)}`}>{nb.train_time_sec.toFixed(4)}</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(nb.pred_time_sec <= svm.pred_time_sec)}`}>{nb.pred_time_sec.toFixed(4)}</td>
                </tr>
                <tr className="hover:bg-brand-50/40 transition-colors">
                  <td className="py-3 px-3.5 font-sans font-bold text-zinc-950">SVM (Linear Kernel)</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(svm.accuracy >= nb.accuracy)}`}>{svm.accuracy.toFixed(4)}</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(svm.precision_macro >= nb.precision_macro)}`}>{svm.precision_macro.toFixed(4)}</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(svm.recall_macro >= nb.recall_macro)}`}>{svm.recall_macro.toFixed(4)}</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(svm.f1_macro >= nb.f1_macro)}`}>{svm.f1_macro.toFixed(4)}</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(cvSvm.f1_macro_mean >= cvNb.f1_macro_mean)}`}>
                    {cvSvm.f1_macro_mean.toFixed(4)} +/- {cvSvm.f1_macro_std.toFixed(4)}
                  </td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(svm.train_time_sec <= nb.train_time_sec)}`}>{svm.train_time_sec.toFixed(4)}</td>
                  <td className={`py-3 px-3 text-right ${cellHighlight(svm.pred_time_sec <= nb.pred_time_sec)}`}>{svm.pred_time_sec.toFixed(4)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="h-[285px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupedComp} margin={{ top: 10, right: 8, left: 0, bottom: 16 }}>
                <defs>
                  <linearGradient id="modelBarSvm" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2E9E5B" />
                    <stop offset="100%" stopColor="#0F3D22" />
                  </linearGradient>
                  <linearGradient id="modelBarNb" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8EE0B0" />
                    <stop offset="100%" stopColor="#4CC37D" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,61,34,0.08)" vertical={false} />
                <XAxis
                  dataKey="metrik"
                  interval={0}
                  angle={-16}
                  textAnchor="end"
                  height={44}
                  tick={{ fill: "#3F4B44", fontSize: 11, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis width={42} domain={[0, 1]} tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={GLASS_TOOLTIP_STYLE} cursor={{ fill: "rgba(46,158,91,0.07)" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="nb" name="Naive Bayes" fill="url(#modelBarNb)" radius={[8, 8, 0, 0]} maxBarSize={40} />
                <Bar dataKey="svm" name="SVM Linear" fill="url(#modelBarSvm)" radius={[8, 8, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* 2. Confusion Matrix + Per-Class Report */}
        <GlassCard className="p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[0.95rem] font-extrabold text-zinc-950">Confusion Matrix &amp; Report</h2>
            <div className="inline-flex p-1 rounded-full bg-white/75 border border-emerald-950/10">
              {[
                { val: false, label: "Jumlah" },
                { val: true, label: "Persen (%)" },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setCmPercent(opt.val)}
                  className={`relative min-h-[40px] sm:min-h-[34px] px-4 py-1.5 text-xs font-bold rounded-full transition-colors ${
                    cmPercent === opt.val ? "text-brand-900" : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  {cmPercent === opt.val && (
                    <motion.span
                      layoutId="cm-mode-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-brand-100/90 rounded-full border border-brand-500/35"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <ConfusionMatrixCard
              title={`Naive Bayes (Acc ${nb.accuracy.toFixed(4)})`}
              matrix={nb.confusion_matrix}
              classes={data.classes}
              asPercent={cmPercent}
            />
            <ConfusionMatrixCard
              title={`SVM Linear (Acc ${svm.accuracy.toFixed(4)})`}
              matrix={svm.confusion_matrix}
              classes={data.classes}
              asPercent={cmPercent}
            />
          </div>

          <div className="pt-3 border-t border-emerald-950/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-sm font-bold text-zinc-950">Classification Report per Kelas</div>
              <div className="inline-flex gap-2">
                {(["svm_linear", "naive_bayes"] as const).map((mk) => (
                  <button
                    key={mk}
                    type="button"
                    onClick={() => setReportModel(mk)}
                    className={`min-h-[44px] sm:min-h-[36px] px-3.5 rounded-full text-xs font-bold border transition-all ${
                      reportModel === mk
                        ? "bg-brand-100/90 text-brand-900 border-brand-500/45 shadow-[0_0_12px_-4px_rgba(46,158,91,0.3)]"
                        : "bg-white/75 text-zinc-600 border-emerald-950/10 hover:text-zinc-950"
                    }`}
                  >
                    {mk === "svm_linear" ? "SVM Linear" : "Naive Bayes"}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-emerald-950/[0.08] bg-white/60">
              <table className="w-full text-xs sm:text-sm border-collapse min-w-[460px]">
                <thead>
                  <tr className="border-b border-emerald-950/[0.08] text-zinc-500 text-left bg-white/70">
                    <th className="py-2.5 px-3.5">Kelas</th>
                    <th className="py-2.5 px-3 text-right">Precision</th>
                    <th className="py-2.5 px-3 text-right">Recall</th>
                    <th className="py-2.5 px-3 text-right">F1-Score</th>
                    <th className="py-2.5 px-3 text-right">Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.06] font-mono-num">
                  {data.classes.map((cls) => {
                    const row = activeReport.per_class[cls];
                    return (
                      <tr key={cls} className="hover:bg-brand-50/40 transition-colors">
                        <td className="py-2.5 px-3.5 font-sans"><LabelBadge label={cls} /></td>
                        <td className="py-2.5 px-3 text-right font-semibold">{row.precision.toFixed(4)}</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{row.recall.toFixed(4)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-brand-900">{row.f1_score.toFixed(4)}</td>
                        <td className="py-2.5 px-3 text-right text-zinc-500">{row.support}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-brand-50/60 font-bold text-zinc-900">
                    <td className="py-2.5 px-3.5 font-sans">Macro Avg</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.macro_avg.precision.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.macro_avg.recall.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.macro_avg.f1_score.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.macro_avg.support}</td>
                  </tr>
                  <tr className="bg-brand-50/60 font-bold text-zinc-900">
                    <td className="py-2.5 px-3.5 font-sans">Weighted Avg</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.weighted_avg.precision.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.weighted_avg.recall.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.weighted_avg.f1_score.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.weighted_avg.support}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </GlassCard>

        {/* 3. Spring Tabs: 5-Fold CV | Split 80/70/60 | Group Split */}
        <GlassCard className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[0.95rem] font-extrabold text-zinc-950">Validasi Model</h2>
            <div className="inline-flex flex-wrap p-1 rounded-full bg-white/75 border border-emerald-950/10 gap-1" role="tablist">
              {[
                { key: "cv", label: "5-Fold CV" },
                { key: "split", label: "Split 80/70/60" },
                { key: "group", label: "Group Split" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={valTab === t.key}
                  onClick={() => setValTab(t.key as "cv" | "split" | "group")}
                  className={`relative min-h-[44px] sm:min-h-[36px] px-4 text-xs font-bold rounded-full transition-colors ${
                    valTab === t.key ? "text-brand-900" : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  {valTab === t.key && (
                    <motion.span
                      layoutId="val-tab-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-brand-100/90 rounded-full border border-brand-500/35"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {valTab === "cv" && (
            <div className="h-[270px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={cvFoldData} margin={{ top: 12, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,61,34,0.08)" />
                  <XAxis dataKey="fold" tick={{ fill: "#3F4B44", fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis width={42} domain={[0.65, 0.95]} tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={GLASS_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="nb_f1" name="Naive Bayes F1-Macro" stroke="#4CC37D" strokeWidth={3} dot={{ r: 5, fill: "#4CC37D" }} />
                  <Line type="monotone" dataKey="svm_f1" name="SVM Linear F1-Macro" stroke="#0F3D22" strokeWidth={3} dot={{ r: 5, fill: "#0F3D22" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {valTab === "split" && (
            <div className="h-[270px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={splitGrouped} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
                  <defs>
                    <linearGradient id="splitBarSvm" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2E9E5B" />
                      <stop offset="100%" stopColor="#0F3D22" />
                    </linearGradient>
                    <linearGradient id="splitBarNb" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8EE0B0" />
                      <stop offset="100%" stopColor="#4CC37D" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,61,34,0.08)" vertical={false} />
                  <XAxis dataKey="split" tick={{ fill: "#3F4B44", fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis width={42} domain={[0, 1]} tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={GLASS_TOOLTIP_STYLE} cursor={{ fill: "rgba(46,158,91,0.07)" }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="nb" name="Naive Bayes F1-Macro" fill="url(#splitBarNb)" radius={[8, 8, 0, 0]} maxBarSize={48} />
                  <Bar dataKey="svm" name="SVM Linear F1-Macro" fill="url(#splitBarSvm)" radius={[8, 8, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {valTab === "group" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="subtle" className="font-mono-num">
                  {gs.train_articles} artikel latih ({gs.train_rows.toLocaleString("id-ID")} teks)
                </Badge>
                <Badge variant="subtle" className="font-mono-num">
                  {gs.test_articles} artikel uji ({gs.test_rows.toLocaleString("id-ID")} teks)
                </Badge>
                <Badge variant="emerald">0 bocor artikel</Badge>
              </div>
              <div className="h-[285px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={groupComp} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                    <defs>
                      <linearGradient id="groupBarSvm" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2E9E5B" />
                        <stop offset="100%" stopColor="#0F3D22" />
                      </linearGradient>
                      <linearGradient id="groupBarNb" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8EE0B0" />
                        <stop offset="100%" stopColor="#4CC37D" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,61,34,0.08)" vertical={false} />
                    <XAxis
                      dataKey="skenario"
                      interval={0}
                      angle={-14}
                      textAnchor="end"
                      height={48}
                      tick={{ fill: "#3F4B44", fontSize: 11, fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis width={42} domain={[0, 1]} tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={GLASS_TOOLTIP_STYLE} cursor={{ fill: "rgba(46,158,91,0.07)" }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="nb" name="Naive Bayes F1-Macro" fill="url(#groupBarNb)" radius={[8, 8, 0, 0]} maxBarSize={44} />
                    <Bar dataKey="svm" name="SVM Linear F1-Macro" fill="url(#groupBarSvm)" radius={[8, 8, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </GlassCard>

        {/* 4. Error Analysis & Top 15 Features */}
        <div className="grid xl:grid-cols-12 gap-4">
          <GlassCard className="min-w-0 xl:col-span-7 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[0.95rem] font-extrabold text-zinc-950">Analisis Kesalahan (80:20)</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="emerald" className="font-mono-num">
                  SVM {data.summary.total_errors_svm}
                </Badge>
                <Badge variant="subtle" className="font-mono-num">
                  NB {data.summary.total_errors_nb} / {data.summary.total_test_rows}
                </Badge>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-2.5">
              <select
                aria-label="Pilih model untuk analisis kesalahan"
                value={errModel}
                onChange={(e) => setErrModel(e.target.value as "svm" | "nb")}
                className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-emerald-950/15 px-3 text-xs font-bold bg-white/85 focus:bg-white focus:border-brand-700"
              >
                <option value="svm">Model: SVM Linear</option>
                <option value="nb">Model: Naive Bayes</option>
              </select>
              <select
                aria-label="Filter label aktual"
                value={errActual}
                onChange={(e) => setErrActual(e.target.value)}
                className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-emerald-950/15 px-3 text-xs font-semibold bg-white/85 focus:bg-white focus:border-brand-700"
              >
                <option value="Semua">Aktual: Semua</option>
                {LABEL_ORDER.map((c) => (
                  <option key={c} value={c}>Aktual: {LABEL_META[c].display}</option>
                ))}
              </select>
              <select
                aria-label="Filter label prediksi"
                value={errPred}
                onChange={(e) => setErrPred(e.target.value)}
                className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-emerald-950/15 px-3 text-xs font-semibold bg-white/85 focus:bg-white focus:border-brand-700"
              >
                <option value="Semua">Prediksi: Semua</option>
                {LABEL_ORDER.map((c) => (
                  <option key={c} value={c}>Prediksi: {LABEL_META[c].display}</option>
                ))}
              </select>
            </div>

            <div className="text-[0.72rem] font-mono-num text-zinc-500">
              {Math.min(35, filteredErrors.length)} / {filteredErrors.length} kasus
            </div>

            <div className="overflow-x-auto max-h-[340px] overflow-y-auto border border-emerald-950/[0.08] rounded-2xl bg-white/60">
              <table className="w-full text-xs border-collapse min-w-[500px]">
                <thead className="sticky top-0 bg-white/95 backdrop-blur-md border-b border-emerald-950/[0.08] text-zinc-500">
                  <tr>
                    <th className="text-left p-2.5">Artikel &amp; Cuplikan</th>
                    <th className="text-left p-2.5">Aktual</th>
                    <th className="text-left p-2.5">Prediksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.06]">
                  {filteredErrors.slice(0, 35).map((r) => (
                    <tr key={`${r.row_id}-${errModel}`} className="hover:bg-brand-50/40 transition-colors">
                      <td className="p-2.5 min-w-[200px] max-w-[340px]">
                        <div className="font-bold text-zinc-950 truncate">{r.judul}</div>
                        <div className="text-zinc-600 line-clamp-2 mt-0.5">{r.teks}</div>
                      </td>
                      <td className="p-2.5 align-top"><LabelBadge label={r.aktual} /></td>
                      <td className="p-2.5 align-top">
                        <LabelBadge label={errModel === "svm" ? r.prediksi_svm : r.prediksi_nb} />
                      </td>
                    </tr>
                  ))}
                  {filteredErrors.length === 0 && (
                    <tr>
                      <td colSpan={3} className="p-6 text-center text-zinc-500">
                        Tidak ada kesalahan untuk kombinasi label ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </GlassCard>

          <GlassCard className="min-w-0 xl:col-span-5 p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[0.95rem] font-extrabold text-zinc-950">Top 15 Fitur N-Gram</h2>
              <Badge variant="subtle">{featModel === "svm_linear" ? "Koefisien" : "Log-Odds"}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                aria-label="Pilih model fitur penting"
                value={featModel}
                onChange={(e) => setFeatModel(e.target.value as "svm_linear" | "naive_bayes")}
                className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-emerald-950/15 px-3 text-xs font-bold bg-white/85 focus:bg-white focus:border-brand-700"
              >
                <option value="svm_linear">SVM Linear</option>
                <option value="naive_bayes">Naive Bayes</option>
              </select>
              <select
                aria-label="Pilih kelas target fitur penting"
                value={featClass}
                onChange={(e) => setFeatClass(e.target.value)}
                className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-emerald-950/15 px-3 text-xs font-bold bg-white/85 focus:bg-white focus:border-brand-700"
              >
                {LABEL_ORDER.map((c) => (
                  <option key={c} value={c}>{LABEL_META[c].display}</option>
                ))}
              </select>
            </div>
            <div className="h-[360px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topFeatData} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,61,34,0.08)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    dataKey="fitur"
                    type="category"
                    width={96}
                    tick={{ fill: "#111827", fontSize: 11, fontWeight: 600 }}
                    tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}...` : v)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={GLASS_TOOLTIP_STYLE} cursor={{ fill: "rgba(46,158,91,0.07)" }} />
                  <Bar dataKey="skor" fill={LABEL_META[featClass]?.bar || "#1F6B3B"} radius={[0, 7, 7, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </div>
      </div>
    </PageTransition>
  );
}
