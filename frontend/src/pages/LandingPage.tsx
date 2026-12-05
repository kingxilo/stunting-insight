import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  List,
  SpinnerGap,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { api } from "../lib/api";
import type { OverviewResponse, PredictResponse } from "../lib/types";
import {
  BrandLogo,
  CountUpNumber,
  ErrorStateCard,
  PageTransition,
  RevealOnScroll,
  ScoreBarList,
  SkeletonCard,
} from "../components/MotionPrimitives";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  SectionKicker,
  Separator,
} from "../components/ui/primitives";

const NAV_LINKS = [
  { id: "uji-klasifikasi", href: "#uji-klasifikasi", label: "Uji Klasifikasi" },
  { id: "konteks-lapangan", href: "#konteks-lapangan", label: "Konteks" },
  { id: "sumber-data", href: "#sumber-data", label: "Sumber" },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [err, setErr] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const scrollLockUntilRef = useRef<number>(0);
  const { scrollYProgress } = useScroll();
  const scrollBarScale = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });

  const [demoText, setDemoText] = useState("");
  const [activeSampleIdx, setActiveSampleIdx] = useState<number | null>(0);
  const [pred, setPred] = useState<PredictResponse | null>(null);
  const [predicting, setPredicting] = useState(false);

  const load = async () => {
    setErr("");
    try {
      const ov = await api.getOverview();
      setData(ov);
      if (ov.samples.length > 0) {
        setDemoText(ov.samples[0].teks);
        const initialPred = await api.predict(ov.samples[0].teks);
        setPred(initialPred);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat ringkasan data.");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const NAVBAR_OFFSET = 84;

  const scrollToSection = (e: MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    setMobileMenu(false);
    const el = document.getElementById(sectionId);
    if (!el) return;
    setActiveSection(sectionId);
    scrollLockUntilRef.current = performance.now() + 750;
    const targetTop = Math.max(0, el.getBoundingClientRect().top + window.scrollY - NAVBAR_OFFSET);
    window.scrollTo({ top: targetTop, behavior: "smooth" });
    window.history.replaceState(null, "", `#${sectionId}`);
  };

  const scrollToTop = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileMenu(false);
    setActiveSection("");
    scrollLockUntilRef.current = performance.now() + 750;
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.history.replaceState(null, "", "/");
  };

  useEffect(() => {
    const updateActiveOnScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);

      if (performance.now() < scrollLockUntilRef.current) {
        return;
      }

      if (y < 140) {
        setActiveSection("");
        return;
      }

      const nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 60;
      if (nearBottom) {
        setActiveSection(NAV_LINKS[NAV_LINKS.length - 1].id);
        return;
      }

      const probe = y + NAVBAR_OFFSET + 36;
      let current = "";
      for (const item of NAV_LINKS) {
        const el = document.getElementById(item.id);
        if (el) {
          const top = el.getBoundingClientRect().top + y;
          if (probe >= top) {
            current = item.id;
          }
        }
      }
      setActiveSection(current);
    };

    updateActiveOnScroll();
    window.addEventListener("scroll", updateActiveOnScroll, { passive: true });
    window.addEventListener("resize", updateActiveOnScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateActiveOnScroll);
      window.removeEventListener("resize", updateActiveOnScroll);
    };
  }, [data]);

  const runDemoPredict = async (textToRun: string) => {
    const clean = textToRun.trim();
    if (!clean) {
      setPred(null);
      return;
    }
    setPredicting(true);
    try {
      const res = await api.predict(clean);
      setPred(res);
    } finally {
      setPredicting(false);
    }
  };

  const svmM = data?.models.svm_linear.metrics_80_20;
  const nbM = data?.models.naive_bayes.metrics_80_20;
  const ds = data?.dataset_summary;

  return (
    <div className="min-h-screen bg-editorial-grid text-zinc-950">
      <a href="#top" className="skip-link">
        Lewati ke konten utama
      </a>

      {/* Fixed Frosted Glass Navbar with Architectural Segmented Pill */}
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className={`fixed top-0 inset-x-0 z-50 border-b transition-all duration-200 ${
          scrolled
            ? "bg-white/90 backdrop-blur-xl border-zinc-200/90 shadow-[0_8px_28px_-14px_rgba(15,61,34,0.16)]"
            : "bg-white/75 backdrop-blur-lg border-zinc-200/70"
        }`}
      >
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-[68px] flex lg:grid lg:grid-cols-[1fr_auto_1fr] items-center justify-between gap-3">
          <a
            href="#top"
            onClick={scrollToTop}
            aria-label="Beranda Stunting Insight"
            className="shrink-0 justify-self-start"
          >
            <BrandLogo />
          </a>

          <nav
            aria-label="Navigasi beranda"
            className="hidden lg:inline-flex items-center gap-0.5 p-1 rounded-full bg-zinc-100/90 border border-zinc-200/80 shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] justify-self-center"
          >
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => scrollToSection(e, link.id)}
                  aria-current={isActive ? "location" : undefined}
                  className={`relative px-4 py-1.5 rounded-full text-[0.83rem] transition-colors ${
                    isActive
                      ? "font-bold text-brand-900"
                      : "font-semibold text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="landing-nav-pill"
                      transition={{ type: "spring", stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded-full bg-white shadow-[0_1px_4px_rgba(15,61,34,0.12)] border border-zinc-200/70"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 justify-self-end shrink-0">
            <div className="hidden lg:block">
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate("/dashboard")}
                className="min-h-[40px] px-5 text-[0.83rem]"
              >
                <span>Buka Dashboard</span>
                <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
              </Button>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              aria-expanded={mobileMenu}
              aria-label="Buka menu navigasi"
              className="lg:hidden inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-full bg-white border border-zinc-200/95 shadow-[0_1px_2px_rgba(0,0,0,0.04)] text-zinc-900 text-sm font-semibold shrink-0"
            >
              {mobileMenu ? <X size={18} aria-hidden="true" /> : <List size={18} aria-hidden="true" />}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* Scroll Progress Accent */}
        <motion.div
          style={{ scaleX: scrollBarScale }}
          className="h-[2px] bg-gradient-to-r from-brand-900 via-brand-700 to-brand-500 origin-left"
          aria-hidden="true"
        />

        <AnimatePresence>
          {mobileMenu && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden overflow-hidden bg-white/95 backdrop-blur-xl border-t border-zinc-200/80 shadow-lg"
            >
              <div className="px-4 py-3.5 space-y-1">
                {NAV_LINKS.map((link) => {
                  const isActive = activeSection === link.id;
                  return (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={(e) => scrollToSection(e, link.id)}
                      aria-current={isActive ? "location" : undefined}
                      className={`block px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm transition-colors ${
                        isActive
                          ? "bg-brand-100 text-brand-900 font-bold"
                          : "font-semibold text-zinc-800 hover:bg-zinc-100"
                      }`}
                    >
                      {link.label}
                    </a>
                  );
                })}
                <div className="pt-2.5">
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => navigate("/dashboard")}
                    className="w-full"
                  >
                    <span>Buka Dashboard</span>
                    <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      <PageTransition>
        <main id="top" className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-[68px] pb-0">
          {err && <ErrorStateCard message={err} onRetry={() => void load()} />}

          {/* HERO: Editorial Typography + Double-Bezel Gallery Frame */}
          <section className="py-6 sm:py-9 lg:min-h-[calc(100dvh-68px)] lg:py-10 lg:flex lg:items-center">
            <div className="w-full grid lg:grid-cols-12 gap-7 sm:gap-9 lg:gap-11 items-center">
              {/* Left Editorial Column */}
              <div className="lg:col-span-6 min-w-0 space-y-6">
                <div className="space-y-4">
                  <motion.h1
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.46, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                    className="text-[clamp(1.9rem,5.1vw,3.25rem)] font-extrabold tracking-[-0.032em] leading-[1.08] text-zinc-950"
                  >
                    Perbandingan <span className="whitespace-nowrap">Naive Bayes</span> &amp; SVM untuk{" "}
                    <span className="font-editorial italic font-semibold text-brand-700 tracking-[-0.015em]">
                      Klasifikasi Status Stunting
                    </span>
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.46, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                    className="text-[0.95rem] sm:text-[1.02rem] leading-[1.68] text-zinc-600 max-w-[48ch]"
                  >
                    Evaluasi kinerja <strong className="font-semibold text-zinc-900">Multinomial Naive Bayes</strong> dan{" "}
                    <strong className="font-semibold text-zinc-900">SVM Linear</strong> pada{" "}
                    <span className="font-mono-num font-semibold text-zinc-900">
                      {(ds?.total_rows ?? 5290).toLocaleString("id-ID")}
                    </span>{" "}
                    teks artikel kesehatan resmi UNICEF, WHO, dan Kemenkes RI.
                  </motion.p>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.44, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-0.5"
                >
                  <motion.a
                    href="#uji-klasifikasi"
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={(e) => scrollToSection(e, "uji-klasifikasi")}
                    className="min-h-[48px] px-6 rounded-full bg-gradient-to-b from-brand-800 to-brand-900 hover:from-brand-700 hover:to-brand-900 text-white font-bold text-sm inline-flex items-center justify-center gap-2 ring-1 ring-inset ring-white/15 transition-all shadow-[0_10px_24px_-6px_rgba(15,61,34,0.48)]"
                  >
                    <span>Coba Klasifikasi Teks</span>
                    <ArrowRight size={15} weight="bold" aria-hidden="true" />
                  </motion.a>

                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => navigate("/model")}
                    className="w-full sm:w-auto"
                  >
                    <span>Detail Evaluasi Model</span>
                    <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
                  </Button>
                </motion.div>

                {/* Minimal Hairline Metric Strip */}
                {ds && (
                  <motion.dl
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.46, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    className="pt-5 border-t border-zinc-200/90 grid grid-cols-3 divide-x divide-zinc-200/80 max-w-[460px]"
                  >
                    {[
                      { val: ds.total_rows, suffix: "", label: "Potongan teks" },
                      { val: ds.unique_articles, suffix: "", label: "Artikel resmi" },
                      { val: ds.num_classes, suffix: " kelas", label: "Target gizi" },
                    ].map((item) => (
                      <div key={item.label} className="px-2.5 sm:px-4 first:pl-0 last:pr-0 min-w-0">
                        <dt className="text-[0.7rem] sm:text-[0.74rem] font-medium text-zinc-500 truncate">
                          {item.label}
                        </dt>
                        <dd className="font-mono-num text-[1.08rem] sm:text-[1.28rem] font-bold text-zinc-950 mt-0.5 leading-tight whitespace-nowrap">
                          <CountUpNumber value={item.val} suffix={item.suffix} />
                        </dd>
                      </div>
                    ))}
                  </motion.dl>
                )}
              </div>

              {/* Right Double-Bezel Gallery Frame */}
              <div className="lg:col-span-6 min-w-0">
                {!data ? (
                  <SkeletonCard className="w-full h-[360px] sm:h-[460px]" />
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 18, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.56, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="p-2 bg-white/90 rounded-[26px] sm:rounded-[28px] border border-zinc-200/90 ring-1 ring-inset ring-black/[0.02] shadow-elevated"
                  >
                    <div className="group relative rounded-[20px] overflow-hidden bg-white sm:bg-brand-900">
                      {data.hero_image && (
                        <motion.img
                          initial={{ scale: 1.05 }}
                          animate={{ scale: 1 }}
                          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                          src={data.hero_image.url}
                          alt={data.hero_image.alt}
                          width={data.hero_image.width}
                          height={data.hero_image.height}
                          fetchPriority="high"
                          className="w-full h-[230px] sm:h-[440px] lg:h-[464px] object-cover object-[center_22%] transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                        />
                      )}

                      {/* Lower scrim on tablet/desktop for crisp floating dock contrast */}
                      <div
                        className="hidden sm:block pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-brand-950/75 via-brand-950/20 to-transparent"
                        aria-hidden="true"
                      />

                      {/* Model Comparison Dock (stacked cleanly on mobile, frosted glass floating on sm+) */}
                      <div className="relative sm:absolute sm:inset-x-3.5 sm:bottom-3.5 rounded-none sm:rounded-[16px] bg-white sm:glass-surface border-t sm:border border-zinc-200/80 sm:border-white/85 sm:shadow-float p-3.5 sm:p-4">
                        <div className="grid grid-cols-2 gap-3 divide-x divide-zinc-200/80">
                          <div className="pr-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[0.72rem] font-bold text-brand-900 truncate">SVM Linear</span>
                              <Badge variant="emerald" className="px-1.5 sm:px-2 py-0 text-[0.64rem]">
                                Terbaik
                              </Badge>
                            </div>
                            <div className="font-mono-num text-[1.24rem] sm:text-[1.48rem] font-bold text-zinc-950 leading-tight mt-0.5">
                              <CountUpNumber value={(svmM?.f1_macro ?? 0) * 100} decimals={2} suffix="%" />
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-zinc-200/80 overflow-hidden my-1.5">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.min(100, (svmM?.f1_macro ?? 0) * 100)}%` }}
                                transition={{ duration: 0.8, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
                                className="h-full rounded-full bg-gradient-to-r from-brand-900 to-brand-500"
                              />
                            </div>
                            <div className="text-[0.68rem] sm:text-[0.7rem] text-zinc-600 font-mono-num truncate">
                              <span className="hidden sm:inline">F1-Macro · </span>Akurasi {((svmM?.accuracy ?? 0) * 100).toFixed(2)}%
                            </div>
                          </div>

                          <div className="pl-3 sm:pl-3.5 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[0.72rem] font-bold text-zinc-700 truncate">Naive Bayes</span>
                              <span className="hidden sm:inline text-[0.66rem] font-semibold text-zinc-500 shrink-0">
                                Multinomial
                              </span>
                            </div>
                            <div className="font-mono-num text-[1.24rem] sm:text-[1.48rem] font-bold text-zinc-900 leading-tight mt-0.5">
                              <CountUpNumber value={(nbM?.f1_macro ?? 0) * 100} decimals={2} suffix="%" />
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-zinc-200/80 overflow-hidden my-1.5">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.min(100, (nbM?.f1_macro ?? 0) * 100)}%` }}
                                transition={{ duration: 0.8, delay: 0.36, ease: [0.16, 1, 0.3, 1] }}
                                className="h-full rounded-full bg-zinc-500"
                              />
                            </div>
                            <div className="text-[0.68rem] sm:text-[0.7rem] text-zinc-600 font-mono-num truncate">
                              <span className="hidden sm:inline">F1-Macro · </span>Akurasi {((nbM?.accuracy ?? 0) * 100).toFixed(2)}%
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>
          </section>

          {/* SECTION 2: Interactive Classifier Workbench */}
          <section id="uji-klasifikasi" className="scroll-mt-[84px] mt-8 lg:mt-4">
            <RevealOnScroll>
              <Card className="overflow-hidden">
                <div className="h-[3px] w-full bg-gradient-to-r from-brand-900 via-brand-700 to-brand-500/70" aria-hidden="true" />
                <div className="p-4 sm:p-6 md:p-8">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 mb-5">
                    <CardHeader>
                      <SectionKicker index="01" label="Uji Klasifikasi" />
                      <CardTitle>Perbandingan Prediksi Teks Secara Instan</CardTitle>
                      <CardDescription>
                        Pilih sampel di bawah atau tempelkan paragraf artikel kesehatan anak untuk membandingkan prediksi kedua model secara langsung.
                      </CardDescription>
                    </CardHeader>
                    <button
                      type="button"
                      onClick={() => navigate("/prediksi")}
                      className="shrink-0 inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 text-xs font-bold text-brand-900 hover:text-brand-700 transition-colors"
                    >
                      <span>Buka halaman Prediksi Teks</span>
                      <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                    </button>
                  </div>

                  <Separator className="mb-5" />

                  {/* Sample Selector Pills */}
                  {data?.samples && (
                    <div className="flex flex-wrap items-center gap-2 mb-5">
                      <span className="text-xs font-semibold text-zinc-500 mr-1">Contoh cepat:</span>
                      {data.samples.map((s, idx) => {
                        const selected = activeSampleIdx === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              setActiveSampleIdx(idx);
                              setDemoText(s.teks);
                              void runDemoPredict(s.teks);
                            }}
                            className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-2 sm:py-1.5 rounded-full border text-xs font-semibold transition-all ${
                              selected
                                ? "bg-brand-900 border-brand-900 text-white shadow-xs"
                                : "bg-zinc-50 hover:bg-white border-zinc-200 hover:border-zinc-300 text-zinc-700 hover:text-zinc-950"
                            }`}
                          >
                            {s.nama}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <CardContent className="grid lg:grid-cols-12 gap-6 items-stretch">
                    {/* Modern Prompt-Box Input Studio */}
                    <div className="lg:col-span-6 min-w-0 flex flex-col">
                      <label htmlFor="landing-demo-textarea" className="text-xs font-bold text-zinc-800 mb-2">
                        Teks artikel atau catatan pertumbuhan
                      </label>
                      <div className="flex-1 flex flex-col rounded-2xl bg-zinc-50/80 border border-zinc-200/95 focus-within:bg-white focus-within:border-brand-700 focus-within:ring-4 focus-within:ring-brand-700/10 transition-all overflow-hidden">
                        <textarea
                          id="landing-demo-textarea"
                          rows={7}
                          maxLength={1500}
                          value={demoText}
                          onChange={(e) => {
                            setDemoText(e.target.value);
                            setActiveSampleIdx(null);
                          }}
                          placeholder="Tempelkan paragraf artikel kesehatan atau pertumbuhan anak..."
                          className="w-full flex-1 min-h-[200px] sm:min-h-[210px] bg-transparent p-4 text-sm text-zinc-900 placeholder:text-zinc-400 leading-relaxed resize-none focus:outline-none"
                        />
                        <div className="px-3.5 py-2.5 bg-white/90 border-t border-zinc-200/80 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <span className="font-mono-num text-[0.72rem] text-zinc-500">
                              {demoText.length}/1500
                            </span>
                            {demoText.trim() && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDemoText("");
                                  setActiveSampleIdx(null);
                                  setPred(null);
                                }}
                                className="min-h-[36px] px-1 text-xs font-semibold text-zinc-500 hover:text-zinc-950 transition-colors"
                              >
                                Bersihkan
                              </button>
                            )}
                          </div>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => void runDemoPredict(demoText)}
                            disabled={predicting || !demoText.trim()}
                            className="min-h-[44px] sm:min-h-[40px] px-5 text-xs"
                          >
                            {predicting && <SpinnerGap size={14} className="animate-spin" aria-hidden="true" />}
                            <span>Klasifikasikan</span>
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Right Output Comparison */}
                    <div className="lg:col-span-6 min-w-0 flex flex-col">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-bold text-zinc-800">Hasil Prediksi Kedua Model</span>
                        {pred && (
                          <Badge variant={pred.svm.label === pred.nb.label ? "emerald" : "amber"}>
                            {pred.svm.label === pred.nb.label ? (
                              <CheckCircle size={13} weight="fill" aria-hidden="true" />
                            ) : (
                              <WarningCircle size={13} weight="fill" aria-hidden="true" />
                            )}
                            <span>{pred.svm.label === pred.nb.label ? "Kedua model sepakat" : "Hasil berbeda"}</span>
                          </Badge>
                        )}
                      </div>
                      <div className="space-y-3 flex-1 flex flex-col justify-between">
                        {pred ? (
                          <>
                            <ScoreBarList title="SVM (Linear Kernel)" block={pred.svm} />
                            <ScoreBarList title="Naive Bayes (MultinomialNB)" block={pred.nb} />
                          </>
                        ) : (
                          <div className="flex-1 flex items-center justify-center rounded-2xl bg-zinc-50 border border-dashed border-zinc-300 p-8 text-sm text-zinc-500 text-center">
                            Pilih contoh di atas atau masukkan teks lalu tekan Klasifikasikan.
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </div>
              </Card>
            </RevealOnScroll>
          </section>

          {/* SECTION 3: Double-Bezel Editorial Context Gallery */}
          {data && data.images.length > 0 && (
            <section id="konteks-lapangan" className="scroll-mt-[84px] mt-12 sm:mt-14">
              <RevealOnScroll>
                <div className="mb-5">
                  <SectionKicker index="02" label="Konteks Lapangan" />
                  <h2 className="text-xl sm:text-[1.5rem] font-extrabold tracking-[-0.025em] text-zinc-950">
                    Pertumbuhan &amp; Gizi Anak
                  </h2>
                  <p className="text-sm text-zinc-600 mt-1 max-w-2xl">
                    Tiga pilar pencegahan stunting yang menjadi inti cakupan data artikel penelitian.
                  </p>
                </div>
              </RevealOnScroll>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                {data.images.map((img, i) => (
                  <RevealOnScroll key={img.key} delay={i * 0.06}>
                    <figure className="group h-full flex flex-col rounded-[24px] bg-white border border-zinc-200/85 ring-1 ring-inset ring-black/[0.02] shadow-card overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-elevated">
                      <div className="p-2 pb-0">
                        <div className="relative rounded-[16px] overflow-hidden bg-zinc-100">
                          <img
                            src={img.url}
                            alt={img.alt}
                            width={img.width}
                            height={img.height}
                            fetchPriority={i === 0 ? "high" : undefined}
                            loading={i === 0 ? undefined : "lazy"}
                            className="w-full h-auto aspect-[3/2] object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                          />
                          <span className="font-mono-num absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full glass-surface text-[0.7rem] font-bold text-brand-900 border border-white/85 shadow-xs">
                            0{i + 1}
                          </span>
                        </div>
                      </div>
                      <figcaption className="p-5 flex-1 flex flex-col">
                        <h3 className="text-[1rem] font-bold text-zinc-950 leading-snug mb-1.5">
                          {img.judul}
                        </h3>
                        <p className="text-[0.84rem] text-zinc-600 leading-relaxed">
                          {img.deskripsi}
                        </p>
                      </figcaption>
                    </figure>
                  </RevealOnScroll>
                ))}
              </div>
            </section>
          )}

          {/* SECTION 4: Asymmetric Bento Pair (Sources + Non-Medical Scope) */}
          <section id="sumber-data" className="scroll-mt-[84px] mt-12 sm:mt-14 grid lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
            <Card className="lg:col-span-7 min-w-0 p-5 sm:p-7 flex flex-col justify-between">
              <div>
                <CardHeader className="mb-5">
                  <SectionKicker index="03" label="Sumber Data" />
                  <CardTitle>Atribusi Sumber Artikel</CardTitle>
                  <CardDescription>
                    Distribusi potongan teks berlabel berdasarkan lembaga kesehatan penerbit resmi.
                  </CardDescription>
                </CardHeader>

                {ds && (
                  <div className="space-y-4">
                    {[
                      ["UNICEF", ds.institution_counts.UNICEF ?? 0, "unicef.org", "https://www.unicef.org"],
                      ["WHO", ds.institution_counts.WHO ?? 0, "who.int", "https://www.who.int"],
                      ["Kemenkes RI", ds.institution_counts["Kemenkes RI"] ?? 0, "kemkes.go.id, keslan, farmalkes", "https://www.kemkes.go.id"],
                    ].map(([name, cnt, dom, url]) => {
                      const num = Number(cnt);
                      const pct = ds.total_rows ? (num / ds.total_rows) * 100 : 0;
                      return (
                        <div key={String(name)}>
                          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm mb-1.5">
                            <span>
                              <strong className="text-zinc-950 font-bold">{String(name)}</strong>{" "}
                              <span className="text-xs text-zinc-500">({String(dom)})</span>
                            </span>
                            <span className="font-mono-num font-semibold text-zinc-900 text-xs sm:text-[0.8rem]">
                              {num.toLocaleString("id-ID")} ({pct.toFixed(1)}%) ·{" "}
                              <a
                                href={String(url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-sans font-bold text-brand-900 hover:underline inline-flex items-center gap-0.5"
                              >
                                Situs <ArrowUpRight size={12} aria-hidden="true" />
                              </a>
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-brand-900 to-brand-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-zinc-200/80 text-xs text-zinc-500">
                Seluruh artikel melalui pembersihan teks dan pelabelan 3 kelas (Sehat, Beresiko Stunting, Stunting).
              </div>
            </Card>

            <div className="lg:col-span-5 min-w-0 dark-wave-panel rounded-[24px] p-5 sm:p-7 text-white ring-1 ring-inset ring-white/10 flex flex-col justify-between shadow-[0_22px_48px_-20px_rgba(7,30,17,0.48)]">
              <div>
                <Badge variant="dark" className="mb-3.5 uppercase tracking-wider text-[0.68rem]">
                  Batasan Penggunaan
                </Badge>
                <h2 className="text-xl font-extrabold leading-snug tracking-[-0.02em] mb-3">
                  Klasifikasi teks artikel, bukan alat diagnosis klinis
                </h2>
                <p className="text-sm text-[#E6F5EC]/90 leading-relaxed">
                  {data?.app.disclaimer}
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-white/15 text-xs text-[#C7F0D6]">
                Konsultasikan pemantauan tumbuh kembang anak dengan dokter atau tenaga kesehatan di Posyandu/Puskesmas.
              </div>
            </div>
          </section>
        </main>

        {/* Full-Width Editorial Footer Aligned to 1160px Spine */}
        <footer className="mt-12 sm:mt-16 bg-brand-950 text-white border-t border-white/10">
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-10 sm:pt-12 pb-24 sm:pb-8">
            <div className="grid md:grid-cols-12 gap-8 lg:gap-10 pb-8 border-b border-white/12 items-start">
              <div className="md:col-span-5 space-y-3.5">
                <div className="flex items-center gap-2.5">
                  <svg
                    width={36}
                    height={36}
                    viewBox="0 0 40 40"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    role="img"
                    aria-label="Logo Stunting Insight"
                    className="shrink-0"
                  >
                    <rect width="40" height="40" rx="10" fill="#1F6B3B" />
                    <path
                      d="M10.5 14.5C10.5 12.6 12.1 11.5 14.4 11.5H18.8V14.2H14.6C13.7 14.2 13.3 14.6 13.3 15.2C13.3 15.8 13.8 16.1 14.9 16.4L16.5 16.8C18.7 17.4 19.7 18.6 19.7 20.5C19.7 22.8 18 24.3 15.2 24.3H10.5V21.5H15.1C16.2 21.5 16.8 21.1 16.8 20.4C16.8 19.8 16.3 19.4 15.1 19.1L13.6 18.7C11.5 18.1 10.5 16.8 10.5 14.5Z"
                      fill="#FFFFFF"
                    />
                    <rect x="22.4" y="21.5" width="3.2" height="7" rx="1.2" fill="#2E9E5B" />
                    <rect x="27.2" y="16.5" width="3.2" height="12" rx="1.2" fill="#6FCF97" />
                    <rect x="32.0" y="11.5" width="3.2" height="17" rx="1.2" fill="#C7F0D6" />
                    <rect x="10.5" y="26.5" width="9.2" height="2" rx="1" fill="#6FCF97" />
                  </svg>
                  <div>
                    <div className="text-base font-extrabold tracking-tight text-white leading-tight">
                      Stunting Insight
                    </div>
                    <div className="text-xs font-medium text-[#C7F0D6]">
                      Analitik Klasifikasi Naive Bayes &amp; SVM
                    </div>
                  </div>
                </div>
                <p className="text-sm text-[#E6F5EC]/85 leading-relaxed max-w-sm">
                  Platform web interaktif untuk perbandingan kinerja Multinomial Naive Bayes dan SVM Linear dalam mengklasifikasikan informasi status stunting anak.
                </p>
              </div>

              <div className="md:col-span-3">
                <div className="text-[0.7rem] font-bold uppercase tracking-wider text-[#C7F0D6] mb-3">
                  Halaman Analisis
                </div>
                <ul className="space-y-2 text-sm">
                  {[
                    ["/dashboard", "Dashboard Ringkasan"],
                    ["/eksplorasi", "Eksplorasi Data"],
                    ["/model", "Perbandingan Model"],
                    ["/prediksi", "Prediksi Teks"],
                    ["/asisten", "Asisten AI"],
                  ].map(([to, lbl]) => (
                    <li key={to}>
                      <button
                        type="button"
                        onClick={() => navigate(to)}
                        className="text-[#E6F5EC]/90 hover:text-white hover:underline text-left font-medium transition-colors"
                      >
                        {lbl}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="md:col-span-4">
                <div className="text-[0.7rem] font-bold uppercase tracking-wider text-[#C7F0D6] mb-3">
                  Lembaga Sumber Data
                </div>
                <div className="space-y-2">
                  {[
                    ["UNICEF", "unicef.org", "https://www.unicef.org"],
                    ["WHO", "who.int", "https://www.who.int"],
                    ["Kemenkes RI", "kemkes.go.id", "https://www.kemkes.go.id"],
                  ].map(([name, domain, url]) => (
                    <a
                      key={name}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 transition-colors"
                    >
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="text-sm font-bold text-white">{name}</span>
                        <span className="text-xs text-[#C7F0D6] truncate">{domain}</span>
                      </div>
                      <ArrowUpRight
                        size={14}
                        weight="bold"
                        className="text-[#C7F0D6] group-hover:text-white shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-5 pr-0 sm:pr-44 flex flex-wrap items-center justify-between gap-2 text-xs text-[#C7F0D6]/85">
              <span>&copy; 2026 Stunting Insight</span>
              <span>Klasifikasi Teks Pertumbuhan &amp; Gizi Anak</span>
            </div>
          </div>
        </footer>
      </PageTransition>
    </div>
  );
}
