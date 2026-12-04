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
    <div className="rounded-xl bg-[#F8FAF9] border border-[#E5ECE8] p-4 overflow-x-auto">
      <div className="text-sm font-bold text-[#111827] mb-3">{title}</div>
      <table className="w-full text-xs border-separate border-spacing-1.5 min-w-[340px]">
        <thead>
          <tr className="text-[#4B5563]">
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
                <td className="p-1.5 font-bold text-[#111827] whitespace-nowrap">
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
                          : "#FFFFFF";
                  const fg = intensity > 0.35 ? "#FFFFFF" : "#111827";
                  return (
                    <td
                      key={ci}
                      className="text-center py-3 px-2 rounded-lg font-extrabold tabular-nums border border-[#D5DDD8]/60 transition-colors"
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
        <SkeletonCard className="h-64" />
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
    win ? "bg-[#E6F5EC] text-[#0F3D22] font-extrabold" : "text-[#111827]";

  return (
    <PageTransition>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-[1.95rem] font-extrabold tracking-tight text-[#111827]">
              Perbandingan Model
            </h1>
            <p className="text-sm text-[#4B5563] mt-0.5">
              Validasi kinerja Multinomial Naive Bayes dan SVM Linear pada split 80:20, 70:30, 60:40, 5-Fold CV, serta Group Split per artikel.
            </p>
          </div>
          <a
            href="/api/model/export-zip"
            download="hasil_nb_svm_stunting.zip"
            className="w-full sm:w-auto min-h-[44px] px-4 rounded-[10px] bg-[#1F6B3B] hover:bg-[#0F3D22] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <DownloadSimple size={17} weight="bold" aria-hidden="true" />
            <span>Ekspor Paket Jurnal (ZIP 300 DPI)</span>
          </a>
        </div>

        {/* Main Comparison Table + Chart */}
        <div className="bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#111827]">
              Algoritma mana yang lebih unggul pada split 80:20 dan 5-Fold CV?
            </h2>
            <span className="px-3 py-1 rounded-md text-xs font-bold bg-[#E6F5EC] text-[#0F3D22] border border-[#B7DEC5]">
              Model Terbaik (CV F1-Macro): {data.summary.best_model_name}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#D5DDD8] text-[#4B5563] text-left">
                  <th className="py-2.5 px-3 font-bold">Algoritma</th>
                  <th className="py-2.5 px-3 font-bold text-right">Accuracy</th>
                  <th className="py-2.5 px-3 font-bold text-right">Precision</th>
                  <th className="py-2.5 px-3 font-bold text-right">Recall</th>
                  <th className="py-2.5 px-3 font-bold text-right">F1-Macro</th>
                  <th className="py-2.5 px-3 font-bold text-right">CV F1 (5-Fold)</th>
                  <th className="py-2.5 px-3 font-bold text-right">Latih (dtk)</th>
                  <th className="py-2.5 px-3 font-bold text-right">Prediksi (dtk)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] tabular-nums">
                <tr>
                  <td className="py-3 px-3 font-bold text-[#111827]">Naive Bayes (MultinomialNB)</td>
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
                <tr>
                  <td className="py-3 px-3 font-bold text-[#111827]">SVM (Linear Kernel)</td>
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

          <div className="h-[290px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupedComp} margin={{ top: 10, right: 8, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F0" vertical={false} />
                <XAxis dataKey="metrik" interval={0} angle={-16} textAnchor="end" height={44} tick={{ fill: "#4B5563", fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                <YAxis width={42} domain={[0, 1]} tick={{ fill: "#525E57", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#111827", border: "none", borderRadius: 10, color: "#fff", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="nb" name="Naive Bayes" fill="#6FCF97" radius={[8, 8, 0, 0]} maxBarSize={42} />
                <Bar dataKey="svm" name="SVM Linear" fill="#14532D" radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Confusion Matrix + Per-Class Report */}
        <div className="bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#111827]">
              Di kelas mana kesalahan prediksi paling sering terjadi?
            </h2>
            <div className="inline-flex p-1 rounded-[10px] bg-[#F4F6F5] border border-[#D5DDD8]">
              {[
                { val: false, label: "Jumlah" },
                { val: true, label: "Persen (%)" },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setCmPercent(opt.val)}
                  className={`relative min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-bold rounded-[8px] ${
                    cmPercent === opt.val ? "text-[#0F3D22]" : "text-[#4B5563]"
                  }`}
                >
                  {cmPercent === opt.val && (
                    <motion.span
                      layoutId="cm-mode-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-[8px] border border-[#D5DDD8]"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <ConfusionMatrixCard
              title={`Naive Bayes (Accuracy ${nb.accuracy.toFixed(4)})`}
              matrix={nb.confusion_matrix}
              classes={data.classes}
              asPercent={cmPercent}
            />
            <ConfusionMatrixCard
              title={`SVM Linear (Accuracy ${svm.accuracy.toFixed(4)})`}
              matrix={svm.confusion_matrix}
              classes={data.classes}
              asPercent={cmPercent}
            />
          </div>

          <div className="pt-2 border-t border-[#EEF2F0]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-sm font-bold text-[#111827]">Classification Report per Kelas</div>
              <div className="inline-flex gap-2">
                {(["svm_linear", "naive_bayes"] as const).map((mk) => (
                  <button
                    key={mk}
                    type="button"
                    onClick={() => setReportModel(mk)}
                    className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-lg text-xs font-bold border ${
                      reportModel === mk
                        ? "bg-[#E6F5EC] text-[#0F3D22] border-[#1F6B3B]"
                        : "bg-white text-[#4B5563] border-[#D5DDD8]"
                    }`}
                  >
                    {mk === "svm_linear" ? "SVM Linear" : "Naive Bayes"}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm border-collapse min-w-[460px]">
                <thead>
                  <tr className="border-b border-[#D5DDD8] text-[#4B5563] text-left">
                    <th className="py-2 px-3">Kelas</th>
                    <th className="py-2 px-3 text-right">Precision</th>
                    <th className="py-2 px-3 text-right">Recall</th>
                    <th className="py-2 px-3 text-right">F1-Score</th>
                    <th className="py-2 px-3 text-right">Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0] tabular-nums">
                  {data.classes.map((cls) => {
                    const row = activeReport.per_class[cls];
                    return (
                      <tr key={cls}>
                        <td className="py-2.5 px-3"><LabelBadge label={cls} /></td>
                        <td className="py-2.5 px-3 text-right font-semibold">{row.precision.toFixed(4)}</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{row.recall.toFixed(4)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#0F3D22]">{row.f1_score.toFixed(4)}</td>
                        <td className="py-2.5 px-3 text-right text-[#4B5563]">{row.support}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-[#F8FAF9] font-bold">
                    <td className="py-2.5 px-3">Macro Avg</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.macro_avg.precision.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.macro_avg.recall.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.macro_avg.f1_score.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.macro_avg.support}</td>
                  </tr>
                  <tr className="bg-[#F8FAF9] font-bold">
                    <td className="py-2.5 px-3">Weighted Avg</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.weighted_avg.precision.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.weighted_avg.recall.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.weighted_avg.f1_score.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">{activeReport.weighted_avg.support}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Spring Tabs: CV | Split Scenarios | Group Split */}
        <div className="bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#111827]">
              Validasi Stabilitas &amp; Uji Anti-Kebocoran Artikel
            </h2>
            <div className="inline-flex flex-wrap p-1 rounded-[10px] bg-[#F4F6F5] border border-[#D5DDD8] gap-1" role="tablist">
              {[
                { key: "cv", label: "5-Fold CV" },
                { key: "split", label: "Split 80 / 70 / 60" },
                { key: "group", label: "Group Split Artikel" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={valTab === t.key}
                  onClick={() => setValTab(t.key as "cv" | "split" | "group")}
                  className={`relative min-h-[44px] sm:min-h-[38px] px-3.5 text-xs font-bold rounded-[8px] ${
                    valTab === t.key ? "text-[#0F3D22]" : "text-[#4B5563]"
                  }`}
                >
                  {valTab === t.key && (
                    <motion.span
                      layoutId="val-tab-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-[8px] border border-[#D5DDD8]"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {valTab === "cv" && (
            <div className="space-y-4">
              <div className="h-[270px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={cvFoldData} margin={{ top: 12, right: 10, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F0" />
                    <XAxis dataKey="fold" tick={{ fill: "#4B5563", fontSize: 12, fontWeight: 600 }} />
                    <YAxis width={42} domain={[0.65, 0.95]} tick={{ fill: "#525E57", fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: "#111827", border: "none", borderRadius: 10, color: "#fff", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="nb_f1" name="Naive Bayes F1-Macro" stroke="#2E9E5B" strokeWidth={3} dot={{ r: 5 }} />
                    <Line type="monotone" dataKey="svm_f1" name="SVM Linear F1-Macro" stroke="#0F3D22" strokeWidth={3} dot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {valTab === "split" && (
            <div className="space-y-4">
              <p className="text-xs text-[#4B5563]">
                Memperbaiki duplikasi skenario split 80:20 di notebook menjadi perbandingan lengkap 80:20, 70:30, dan 60:40 (seed 42).
              </p>
              <div className="h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={splitGrouped} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F0" vertical={false} />
                    <XAxis dataKey="split" tick={{ fill: "#4B5563", fontSize: 12, fontWeight: 600 }} />
                    <YAxis width={42} domain={[0, 1]} tick={{ fill: "#525E57", fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: "#111827", border: "none", borderRadius: 10, color: "#fff", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="nb" name="Naive Bayes F1-Macro" fill="#6FCF97" radius={[8, 8, 0, 0]} maxBarSize={48} />
                    <Bar dataKey="svm" name="SVM Linear F1-Macro" fill="#14532D" radius={[8, 8, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {valTab === "group" && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#FEF3C7] border border-[#D97706]/35 p-4 text-xs sm:text-sm text-[#92400E] leading-relaxed">
                <strong>Mengapa Group Split per Artikel Ini Penting?</strong> Dataset berisi{" "}
                <strong>{data.dataset_summary.total_rows.toLocaleString("id-ID")} potongan teks</strong> dari{" "}
                <strong>{data.dataset_summary.unique_articles} artikel unik</strong>. Pada split acak biasa, potongan dari artikel yang sama dapat masuk ke data latih dan uji sekaligus (data leakage). Pada Group Split,{" "}
                <strong>{gs.train_articles} artikel ({gs.train_rows.toLocaleString("id-ID")} baris)</strong> dipisahkan ketat dari{" "}
                <strong>{gs.test_articles} artikel baru ({gs.test_rows.toLocaleString("id-ID")} baris)</strong>.
              </div>
              <div className="h-[290px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={groupComp} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F0" vertical={false} />
                    <XAxis dataKey="skenario" interval={0} angle={-14} textAnchor="end" height={48} tick={{ fill: "#4B5563", fontSize: 11, fontWeight: 600 }} />
                    <YAxis width={42} domain={[0, 1]} tick={{ fill: "#525E57", fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: "#111827", border: "none", borderRadius: 10, color: "#fff", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="nb" name="Naive Bayes F1-Macro" fill="#6FCF97" radius={[8, 8, 0, 0]} maxBarSize={44} />
                    <Bar dataKey="svm" name="SVM Linear F1-Macro" fill="#14532D" radius={[8, 8, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        {/* Error Analysis & Top Important Features */}
        <div className="grid xl:grid-cols-12 gap-4">
          <div className="min-w-0 xl:col-span-7 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#111827]">Analisis Kesalahan Prediksi (Uji 80:20)</h2>
              <p className="text-xs text-[#4B5563]">
                Salah prediksi SVM: <strong>{data.summary.total_errors_svm}</strong> · Naive Bayes:{" "}
                <strong>{data.summary.total_errors_nb}</strong> dari {data.summary.total_test_rows} data uji.
              </p>
            </div>

            <div className="grid sm:grid-cols-3 gap-2.5">
              <select
                aria-label="Pilih model untuk analisis kesalahan"
                value={errModel}
                onChange={(e) => setErrModel(e.target.value as "svm" | "nb")}
                className="min-h-[44px] sm:min-h-[40px] rounded-lg border border-[#85948B] px-3 text-xs font-bold bg-white"
              >
                <option value="svm">Model: SVM Linear</option>
                <option value="nb">Model: Naive Bayes</option>
              </select>
              <select
                aria-label="Filter label aktual"
                value={errActual}
                onChange={(e) => setErrActual(e.target.value)}
                className="min-h-[44px] sm:min-h-[40px] rounded-lg border border-[#85948B] px-3 text-xs font-semibold bg-white"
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
                className="min-h-[44px] sm:min-h-[40px] rounded-lg border border-[#85948B] px-3 text-xs font-semibold bg-white"
              >
                <option value="Semua">Prediksi: Semua</option>
                {LABEL_ORDER.map((c) => (
                  <option key={c} value={c}>Prediksi: {LABEL_META[c].display}</option>
                ))}
              </select>
            </div>

            <div className="text-xs text-[#525E57]">Menampilkan {Math.min(35, filteredErrors.length)} dari {filteredErrors.length} kasus.</div>

            <div className="overflow-x-auto max-h-[340px] overflow-y-auto border border-[#EEF2F0] rounded-xl">
              <table className="w-full text-xs border-collapse min-w-[500px]">
                <thead className="sticky top-0 bg-[#F8FAF9] border-b border-[#D5DDD8] text-[#4B5563]">
                  <tr>
                    <th className="text-left p-2.5">Artikel &amp; Cuplikan</th>
                    <th className="text-left p-2.5">Aktual</th>
                    <th className="text-left p-2.5">Prediksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0]">
                  {filteredErrors.slice(0, 35).map((r) => (
                    <tr key={`${r.row_id}-${errModel}`} className="hover:bg-[#F8FAF9]">
                      <td className="p-2.5 min-w-[200px] max-w-[340px]">
                        <div className="font-bold text-[#111827] truncate">{r.judul}</div>
                        <div className="text-[#4B5563] line-clamp-2 mt-0.5">{r.teks}</div>
                      </td>
                      <td className="p-2.5 align-top"><LabelBadge label={r.aktual} /></td>
                      <td className="p-2.5 align-top">
                        <LabelBadge label={errModel === "svm" ? r.prediksi_svm : r.prediksi_nb} />
                      </td>
                    </tr>
                  ))}
                  {filteredErrors.length === 0 && (
                    <tr>
                      <td colSpan={3} className="p-6 text-center text-[#4B5563]">
                        Tidak ada kesalahan prediksi untuk pasangan label ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="min-w-0 xl:col-span-5 bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#111827]">15 Fitur N-Gram Terpenting</h2>
              <p className="text-xs text-[#4B5563]">Bobot koefisien SVM Linear atau log-odds Naive Bayes per kelas.</p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                aria-label="Pilih model fitur penting"
                value={featModel}
                onChange={(e) => setFeatModel(e.target.value as "svm_linear" | "naive_bayes")}
                className="min-h-[44px] sm:min-h-[40px] rounded-lg border border-[#85948B] px-3 text-xs font-bold bg-white"
              >
                <option value="svm_linear">SVM Linear</option>
                <option value="naive_bayes">Naive Bayes</option>
              </select>
              <select
                aria-label="Pilih kelas target fitur penting"
                value={featClass}
                onChange={(e) => setFeatClass(e.target.value)}
                className="min-h-[44px] sm:min-h-[40px] rounded-lg border border-[#85948B] px-3 text-xs font-bold bg-white"
              >
                {LABEL_ORDER.map((c) => (
                  <option key={c} value={c}>{LABEL_META[c].display}</option>
                ))}
              </select>
            </div>
            <div className="h-[360px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topFeatData} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F0" horizontal={false} />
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
                  <Tooltip contentStyle={{ backgroundColor: "#111827", border: "none", borderRadius: 10, color: "#fff", fontSize: 12 }} />
                  <Bar dataKey="skor" fill={LABEL_META[featClass]?.bar || "#1F6B3B"} radius={[0, 6, 6, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
