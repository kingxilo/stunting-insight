import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  List,
  Scales,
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
  LABEL_META,
  LabelBadge,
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
  CardHeader,
  CardTitle,
  GlassEmeraldCard,
  Separator,
} from "../components/ui/primitives";

const NAV_LINKS = [
  { id: "uji-klasifikasi", href: "#uji-klasifikasi", label: "Uji Klasifikasi" },
  { id: "konteks-lapangan", href: "#konteks-lapangan", label: "Konteks" },
  { id: "sumber-data", href: "#sumber-data", label: "Sumber" },
];

const FIELD_PILLAR_EXTRAS = [
  {
    tag: "Deteksi Dini",
    points: [
      "Pengukuran rutin panjang atau tinggi badan balita setiap bulan",
      "Pencatatan kurva pertumbuhan KMS untuk pantauan cepat",
    ],
  },
  {
    tag: "Evaluasi Klinis",
    points: [
      "Skrining infeksi berulang dan diare kronis sejak dini",
      "Pemantauan kelengkapan imunisasi dasar sesuai jadwal",
    ],
  },
  {
    tag: "Nutrisi 1.000 HPK",
    points: [
      "ASI eksklusif 6 bulan dilanjutkan MPASI kaya protein hewani",
      "Kecukupan zat besi, vitamin A, dan mikronutrien harian",
    ],
  },
];

const CLASS_CONTEXT_ITEMS = [
  {
    key: "sehat",
    summary:
      "Artikel mengenai pertumbuhan tinggi badan sesuai kurva WHO, pemenuhan gizi seimbang, ASI eksklusif, dan imunisasi dasar lengkap.",
  },
  {
    key: "beresiko stunting",
    summary:
      "Artikel mengenai faktor risiko seperti anemia ibu hamil, pola makan belum optimal, akses sanitasi kurang, dan paparan infeksi berulang.",
  },
  {
    key: "stunting",
    summary:
      "Artikel mengenai kondisi gagal tumbuh kronis, tinggi badan di bawah standar -2 SD WHO, serta dampak jangka panjang terhadap perkembangan anak.",
  },
] as const;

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
  const [activeSampleIdx, setActiveSampleIdx] = useState<number | null>(null);
  const [pred, setPred] = useState<PredictResponse | null>(null);
  const [predicting, setPredicting] = useState(false);

  const load = async () => {
    setErr("");
    try {
      const ov = await api.getOverview();
      setData(ov);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat ringkasan data.");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const NAVBAR_OFFSET = 96;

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
      setScrolled(y > 14);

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

      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        className="fixed top-0 inset-x-0 z-50 px-3 sm:px-6 pt-2.5 sm:pt-3.5 pointer-events-none"
      >
        <div
          className={`pointer-events-auto max-w-[1160px] mx-auto rounded-2xl sm:rounded-full glass-nav-floating overflow-hidden transition-all duration-200 ${
            scrolled
              ? "bg-white/84 shadow-[0_18px_42px_-16px_rgba(15,61,34,0.22),0_0_24px_-8px_rgba(46,158,91,0.16)]"
              : ""
          }`}
        >
          <div className="px-3.5 sm:px-5 h-[60px] sm:h-[64px] flex lg:grid lg:grid-cols-[1fr_auto_1fr] items-center justify-between gap-3">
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
              className="hidden lg:inline-flex items-center gap-0.5 p-1 rounded-full bg-emerald-950/[0.04] border border-white/85 shadow-[inset_0_1px_2px_rgba(15,61,34,0.04)] justify-self-center"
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
                        : "font-semibold text-zinc-700 hover:text-zinc-950"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="landing-nav-pill"
                        transition={{ type: "spring", stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_rgba(15,61,34,0.12)] border border-emerald-950/[0.08]"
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
                </Button>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenu((v) => !v)}
                aria-expanded={mobileMenu}
                aria-label="Buka menu navigasi"
                className="lg:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full bg-white/85 border border-[#7C8F84] text-zinc-900 text-sm font-semibold shrink-0"
              >
                {mobileMenu ? <X size={18} aria-hidden="true" /> : <List size={18} aria-hidden="true" />}
                <span>Menu</span>
              </button>
            </div>
          </div>

          <motion.div
            style={{ scaleX: scrollBarScale }}
            className="h-[2px] bg-gradient-to-r from-brand-900 via-brand-700 to-brand-400 origin-left"
            aria-hidden="true"
          />
        </div>

        <AnimatePresence>
          {mobileMenu && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto lg:hidden max-w-[1160px] mx-auto mt-2 rounded-2xl bg-white/94 backdrop-blur-2xl border border-white/90 shadow-elevated overflow-hidden"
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
                          : "font-semibold text-zinc-800 hover:bg-brand-50"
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
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      <PageTransition>
        <main id="top" className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-[82px] sm:pt-[92px] pb-0">
          {err && <ErrorStateCard message={err} onRetry={() => void load()} />}

          <section className="py-6 sm:py-9 lg:min-h-[calc(100dvh-92px)] lg:py-10 lg:flex lg:items-center">
            <div className="w-full grid lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-11 items-center">
              <div className="lg:col-span-6 min-w-0 space-y-6">
                <div className="space-y-4">
                  <motion.h1
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.46, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                    className="text-[clamp(1.95rem,5.1vw,3.3rem)] font-extrabold tracking-[-0.032em] leading-[1.08] text-zinc-950"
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
                    className="text-[0.95rem] sm:text-[1.02rem] leading-[1.68] text-zinc-700 max-w-[48ch]"
                  >
                    Evaluasi kinerja <strong className="font-semibold text-zinc-950">Multinomial Naive Bayes</strong> dan{" "}
                    <strong className="font-semibold text-zinc-950">SVM Linear</strong> pada{" "}
                    <span className="font-mono-num font-semibold text-zinc-950">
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
                    className="min-h-[48px] px-6 rounded-full emerald-btn-glow text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-all"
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
                  </Button>
                </motion.div>

                {ds && (
                  <motion.dl
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.46, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="grid grid-cols-3 gap-2.5 sm:gap-3.5 max-w-[490px] pt-1"
                  >
                    {[
                      { val: ds.total_rows, suffix: "", label: "Potongan teks" },
                      { val: ds.unique_articles, suffix: "", label: "Artikel resmi" },
                      { val: ds.num_classes, suffix: " kelas", label: "Target gizi" },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="min-w-0 rounded-2xl glass-card glass-card-hover px-3 sm:px-4 py-3 sm:py-3.5 ring-1 ring-emerald-950/[0.04]"
                      >
                        <dt className="text-[0.7rem] sm:text-xs font-semibold text-[#525E57] truncate">
                          {item.label}
                        </dt>
                        <dd className="font-mono-num text-[1.12rem] sm:text-[1.35rem] font-extrabold text-zinc-950 mt-0.5 leading-tight whitespace-nowrap">
                          <CountUpNumber value={item.val} suffix={item.suffix} />
                        </dd>
                      </div>
                    ))}
                  </motion.dl>
                )}
              </div>

              <div className="lg:col-span-6 min-w-0 relative">
                {!data ? (
                  <SkeletonCard className="w-full h-[360px] sm:h-[460px]" />
                ) : (
                  <>
                    <div
                      className="pointer-events-none absolute -inset-3 rounded-[36px] bg-gradient-to-tr from-brand-500/22 via-brand-400/10 to-white/40 blur-2xl"
                      aria-hidden="true"
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 14, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                      className="relative p-2.5 bg-white/62 backdrop-blur-2xl rounded-[28px] border border-white/90 ring-1 ring-emerald-950/[0.06] shadow-[0_28px_64px_-22px_rgba(15,61,34,0.28),0_0_40px_-10px_rgba(46,158,91,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]"
                    >
                      <div className="group relative rounded-[20px] overflow-hidden bg-white sm:bg-brand-900">
                        {data.hero_image && (
                          <motion.img
                            initial={{ scale: 1.04 }}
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

                        <div
                          className="hidden sm:block pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-brand-950/75 via-brand-950/20 to-transparent"
                          aria-hidden="true"
                        />

                        <div className="relative sm:absolute sm:inset-x-3.5 sm:bottom-3.5 rounded-none sm:rounded-[18px] bg-white sm:bg-white/80 sm:backdrop-blur-2xl border-t sm:border border-emerald-950/10 sm:border-white/90 sm:shadow-[0_14px_36px_-10px_rgba(8,34,19,0.3)] p-3.5 sm:p-4">
                          <div className="grid grid-cols-2 gap-3 divide-x divide-emerald-950/10">
                            <div className="pr-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-bold text-brand-900 truncate">SVM Linear</span>
                                <Badge variant="emerald" className="px-2 py-0 text-[0.68rem]">
                                  Terbaik
                                </Badge>
                              </div>
                              <div className="font-mono-num text-[1.28rem] sm:text-[1.52rem] font-extrabold text-zinc-950 leading-tight mt-0.5">
                                <CountUpNumber value={(svmM?.f1_macro ?? 0) * 100} decimals={2} suffix="%" />
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-emerald-950/10 overflow-hidden my-1.5">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${Math.min(100, (svmM?.f1_macro ?? 0) * 100)}%` }}
                                  transition={{ duration: 0.8, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
                                  className="h-full rounded-full bg-gradient-to-r from-brand-900 via-brand-700 to-brand-400"
                                />
                              </div>
                              <div className="text-[0.7rem] text-[#525E57] font-mono-num truncate">
                                <span className="hidden sm:inline">F1-Macro · </span>Akurasi {((svmM?.accuracy ?? 0) * 100).toFixed(2)}%
                              </div>
                            </div>

                            <div className="pl-3 sm:pl-3.5 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-bold text-zinc-800 truncate">Naive Bayes</span>
                              </div>
                              <div className="font-mono-num text-[1.28rem] sm:text-[1.52rem] font-extrabold text-zinc-900 leading-tight mt-0.5">
                                <CountUpNumber value={(nbM?.f1_macro ?? 0) * 100} decimals={2} suffix="%" />
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-emerald-950/10 overflow-hidden my-1.5">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${Math.min(100, (nbM?.f1_macro ?? 0) * 100)}%` }}
                                  transition={{ duration: 0.8, delay: 0.36, ease: [0.16, 1, 0.3, 1] }}
                                  className="h-full rounded-full bg-zinc-500"
                                />
                              </div>
                              <div className="text-[0.7rem] text-[#525E57] font-mono-num truncate">
                                <span className="hidden sm:inline">F1-Macro · </span>Akurasi {((nbM?.accuracy ?? 0) * 100).toFixed(2)}%
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </>
                )}
              </div>
            </div>
          </section>

          <section id="uji-klasifikasi" className="scroll-mt-[96px] mt-8 lg:mt-4">
            <RevealOnScroll>
              <Card className="rounded-[28px] overflow-hidden ring-1 ring-emerald-950/[0.06]">
                <div className="h-[3px] w-full bg-gradient-to-r from-brand-900 via-brand-500 to-brand-400/70" aria-hidden="true" />
                <div className="p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <CardHeader className="space-y-1">
                      <CardTitle>Uji Klasifikasi Teks</CardTitle>
                      <p className="text-xs sm:text-sm text-[#525E57]">
                        Ketik atau tempel teks untuk melihat hasil klasifikasi SVM Linear dan Naive Bayes.
                      </p>
                    </CardHeader>
                    <button
                      type="button"
                      onClick={() => navigate("/prediksi")}
                      className="shrink-0 inline-flex items-center justify-center min-h-[44px] sm:min-h-[38px] px-4 rounded-full bg-white/75 hover:bg-brand-100/80 border border-emerald-950/10 hover:border-brand-500/40 text-xs font-bold text-brand-900 transition-all"
                    >
                      <span>Buka halaman Prediksi Teks</span>
                    </button>
                  </div>

                  <Separator className="my-4" />

                  {data?.samples && (
                    <div className="flex flex-wrap items-center gap-2 mb-4">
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
                            className={`min-h-[44px] sm:min-h-[36px] px-4 py-1.5 rounded-full border text-xs font-semibold transition-all ${
                              selected
                                ? "emerald-btn-glow border-transparent text-white"
                                : "bg-white/75 hover:bg-brand-50/95 border-[#7C8F84] hover:border-brand-700 text-zinc-800 hover:text-brand-900"
                            }`}
                          >
                            {s.nama}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <CardContent className="grid lg:grid-cols-12 gap-5 items-stretch">
                    <div className="lg:col-span-6 min-w-0 flex flex-col">
                      <div className="min-h-[28px] flex items-center justify-between gap-2 mb-2">
                        <label htmlFor="landing-demo-textarea" className="text-xs font-bold text-zinc-800">
                          Masukkan Teks
                        </label>
                      </div>
                      <div className="flex-1 flex flex-col rounded-2xl bg-white/75 backdrop-blur-md border border-[#7C8F84] focus-within:bg-white focus-within:border-brand-700 focus-within:ring-4 focus-within:ring-brand-500/15 transition-all overflow-hidden">
                        <textarea
                          id="landing-demo-textarea"
                          rows={6}
                          maxLength={1500}
                          value={demoText}
                          onChange={(e) => {
                            setDemoText(e.target.value);
                            setActiveSampleIdx(null);
                          }}
                          placeholder="Tulis atau tempel paragraf terkait pertumbuhan atau gizi anak di sini..."
                          className="w-full flex-1 min-h-[180px] sm:min-h-[210px] bg-transparent p-4 text-sm text-zinc-950 placeholder:text-zinc-500 leading-relaxed resize-none focus:outline-none"
                        />
                        <div className="px-3.5 py-2.5 bg-white/75 backdrop-blur-md border-t border-emerald-950/[0.08] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <span className="font-mono-num text-xs text-[#525E57]">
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
                                className="min-h-[36px] px-2 rounded-full text-xs font-semibold text-[#525E57] hover:text-zinc-950 hover:bg-brand-50 transition-colors"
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

                    <div className="lg:col-span-6 min-w-0 flex flex-col">
                      <div className="min-h-[28px] flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-bold text-zinc-800">Hasil Klasifikasi</span>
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
                          <div className="flex-1 min-h-[234px] flex flex-col items-center justify-center rounded-2xl bg-white/65 backdrop-blur-md border border-dashed border-[#7C8F84]/80 p-6 text-center">
                            <div className="w-11 h-11 rounded-2xl bg-brand-100/90 text-brand-800 flex items-center justify-center mb-3">
                              <Scales size={22} weight="bold" aria-hidden="true" />
                            </div>
                            <div className="text-sm font-bold text-zinc-950">Belum ada hasil klasifikasi</div>
                            <p className="text-xs text-[#525E57] max-w-xs mt-1 leading-relaxed">
                              Masukkan teks di sebelah kiri atau pilih contoh di atas, lalu klik Klasifikasikan.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </div>
              </Card>
            </RevealOnScroll>
          </section>

          {data && data.images.length > 0 && (
            <section id="konteks-lapangan" className="scroll-mt-[96px] mt-12 sm:mt-16 space-y-6">
              <RevealOnScroll>
                <div className="space-y-1.5 max-w-2xl">
                  <h2 className="text-xl sm:text-[1.6rem] font-extrabold tracking-[-0.025em] text-zinc-950">
                    Pertumbuhan &amp; Gizi Anak
                  </h2>
                  <p className="text-sm text-[#525E57] leading-relaxed">
                    Tiga pilar pemantauan lapangan dan cakupan tiga kelas status gizi yang menjadi dasar pelabelan korpus penelitian.
                  </p>
                </div>
              </RevealOnScroll>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                {data.images.map((img, i) => {
                  const extra = FIELD_PILLAR_EXTRAS[i];
                  return (
                    <RevealOnScroll key={img.key} delay={i * 0.06}>
                      <figure className="group h-full flex flex-col rounded-[26px] bg-white/74 backdrop-blur-2xl border border-white/90 glass-card-hover ring-1 ring-emerald-950/[0.05] shadow-[0_14px_34px_-18px_rgba(15,61,34,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] overflow-hidden">
                        <div className="p-2.5 pb-0">
                          <div className="relative rounded-[18px] overflow-hidden bg-emerald-50 ring-1 ring-emerald-950/[0.06]">
                            <img
                              src={img.url}
                              alt={img.alt}
                              width={img.width}
                              height={img.height}
                              fetchPriority={i === 0 ? "high" : undefined}
                              loading={i === 0 ? undefined : "lazy"}
                              className="w-full h-auto aspect-[3/2] object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                            />
                            {extra && (
                              <span className="absolute top-2.5 left-2.5 px-3 py-1 rounded-full bg-white/85 backdrop-blur-md border border-white/90 text-[0.7rem] font-bold text-brand-900 shadow-xs">
                                {extra.tag}
                              </span>
                            )}
                          </div>
                        </div>
                        <figcaption className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div>
                            <h3 className="text-[1rem] font-bold text-zinc-950 leading-snug mb-1.5">
                              {img.judul}
                            </h3>
                            <p className="text-[0.84rem] text-zinc-700 leading-relaxed">
                              {img.deskripsi}
                            </p>
                          </div>
                          {extra && (
                            <ul className="pt-3.5 border-t border-emerald-950/[0.07] space-y-2">
                              {extra.points.map((pt) => (
                                <li key={pt} className="flex items-start gap-2 text-xs text-[#3F4B44] leading-snug">
                                  <CheckCircle
                                    size={14}
                                    weight="fill"
                                    className="shrink-0 mt-0.5 text-brand-700"
                                    aria-hidden="true"
                                  />
                                  <span>{pt}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </figcaption>
                      </figure>
                    </RevealOnScroll>
                  );
                })}
              </div>

              {ds && (
                <RevealOnScroll delay={0.1}>
                  <div className="grid md:grid-cols-3 gap-4 sm:gap-5">
                    {CLASS_CONTEXT_ITEMS.map((cls) => {
                      const count = ds.label_counts[cls.key] ?? 0;
                      const pct = ds.label_pct[cls.key] ?? 0;
                      const barColor = LABEL_META[cls.key]?.bar || "#1F6B3B";
                      return (
                        <div
                          key={cls.key}
                          className="min-w-0 rounded-[24px] glass-card glass-card-hover p-5 flex flex-col justify-between gap-4 ring-1 ring-emerald-950/[0.05]"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <LabelBadge label={cls.key} />
                              <span className="font-mono-num text-xs font-bold text-zinc-900">
                                {count.toLocaleString("id-ID")} teks ({pct.toFixed(1)}%)
                              </span>
                            </div>
                            <p className="text-xs sm:text-[0.83rem] text-zinc-700 leading-relaxed">
                              {cls.summary}
                            </p>
                          </div>

                          <div className="space-y-3">
                            <div className="h-1.5 w-full rounded-full bg-emerald-950/[0.08] overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${Math.min(100, pct)}%`, backgroundColor: barColor }}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => navigate(`/eksplorasi?label=${encodeURIComponent(cls.key)}`)}
                              className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 text-xs font-bold text-brand-900 hover:text-brand-700 hover:underline transition-colors"
                            >
                              <span>Lihat data kelas ini</span>
                              <ArrowRight size={13} weight="bold" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </RevealOnScroll>
              )}
            </section>
          )}

          <section id="sumber-data" className="scroll-mt-[96px] mt-12 sm:mt-16 grid lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
            <Card className="lg:col-span-7 min-w-0 rounded-[26px] p-5 sm:p-7 flex flex-col justify-between">
              <div>
                <CardHeader className="mb-5">
                  <CardTitle>Atribusi Sumber Artikel</CardTitle>
                </CardHeader>

                {ds && (
                  <div className="space-y-3">
                    {[
                      ["UNICEF", ds.institution_counts.UNICEF ?? 0, "unicef.org", "https://www.unicef.org"],
                      ["WHO", ds.institution_counts.WHO ?? 0, "who.int", "https://www.who.int"],
                      ["Kemenkes RI", ds.institution_counts["Kemenkes RI"] ?? 0, "kemkes.go.id, keslan, farmalkes", "https://www.kemkes.go.id"],
                    ].map(([name, cnt, dom, url]) => {
                      const num = Number(cnt);
                      const pct = ds.total_rows ? (num / ds.total_rows) * 100 : 0;
                      return (
                        <div
                          key={String(name)}
                          className="rounded-2xl bg-white/70 border border-emerald-950/[0.07] hover:border-brand-500/40 p-3.5 transition-all"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm mb-2">
                            <span>
                              <strong className="text-zinc-950 font-bold">{String(name)}</strong>{" "}
                              <span className="text-xs text-[#525E57]">({String(dom)})</span>
                            </span>
                            <span className="font-mono-num font-semibold text-zinc-900 text-xs sm:text-[0.8rem]">
                              {num.toLocaleString("id-ID")} ({pct.toFixed(1)}%) ·{" "}
                              <a
                                href={String(url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold text-brand-900 hover:text-brand-700 hover:underline inline-flex items-center gap-0.5"
                              >
                                Situs <ArrowUpRight size={12} aria-hidden="true" />
                              </a>
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-emerald-950/[0.07] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-brand-900 via-brand-700 to-brand-400"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-emerald-950/[0.08] text-xs text-[#525E57]">
                Seluruh artikel melalui pembersihan teks dan pelabelan 3 kelas (Sehat, Beresiko Stunting, Stunting).
              </div>
            </Card>

            <GlassEmeraldCard className="lg:col-span-5 min-w-0 rounded-[26px] p-5 sm:p-7 flex flex-col justify-between">
              <div>
                <h2 className="text-xl font-extrabold leading-snug tracking-[-0.02em] mb-3 text-white">
                  Klasifikasi teks artikel, bukan alat diagnosis klinis
                </h2>
                <p className="text-sm text-[#E6F5EC]/92 leading-relaxed">
                  {data?.app.disclaimer}
                </p>
              </div>
              <div className="mt-6 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5 text-xs text-[#E3F7EB] leading-relaxed">
                Konsultasikan pemantauan tumbuh kembang anak dengan dokter atau tenaga kesehatan di Posyandu/Puskesmas.
              </div>
            </GlassEmeraldCard>
          </section>
        </main>

        <footer className="relative mt-14 sm:mt-16 bg-gradient-to-b from-[#0C311B] to-[#071E11] text-white border-t border-white/15 overflow-hidden">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_60%_100%_at_50%_0%,rgba(76,195,125,0.2),transparent_70%)]"
            aria-hidden="true"
          />
          <div className="relative max-w-[1160px] mx-auto px-4 sm:px-6 pt-10 sm:pt-12 pb-24 sm:pb-8">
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
                <div className="text-xs font-bold text-[#C7F0D6] mb-3">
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
                <div className="text-xs font-bold text-[#C7F0D6] mb-3">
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
                      className="group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.07] backdrop-blur-md hover:bg-white/[0.14] border border-white/15 hover:border-brand-400/45 transition-all"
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
