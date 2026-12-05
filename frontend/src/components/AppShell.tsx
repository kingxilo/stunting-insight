import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Brain,
  ChartBar,
  ChatsCircle,
  House,
  List,
  Scales,
  SidebarSimple,
  SquaresFour,
  X,
} from "@phosphor-icons/react";
import { BrandLogo, SiteFooter } from "./MotionPrimitives";

const ANALYSIS_NAV = [
  { to: "/dashboard", label: "Dashboard", icon: SquaresFour },
  { to: "/eksplorasi", label: "Eksplorasi Data", icon: ChartBar },
  { to: "/model", label: "Perbandingan Model", icon: Scales },
  { to: "/prediksi", label: "Prediksi Teks", icon: Brain },
  { to: "/asisten", label: "Asisten AI", icon: ChatsCircle },
];

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/eksplorasi": "Eksplorasi Data",
  "/model": "Perbandingan Model",
  "/prediksi": "Prediksi Teks",
  "/asisten": "Asisten AI",
};

interface Props {
  children: ReactNode;
  disclaimer?: string;
}

export function AppShell({ children, disclaimer }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasMobileOpenRef = useRef(false);

  const pageTitle = ROUTE_TITLES[location.pathname] || "Dashboard";

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (mobileOpen) {
      wasMobileOpenRef.current = true;
      const raf = requestAnimationFrame(() => closeBtnRef.current?.focus());
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") setMobileOpen(false);
      };
      window.addEventListener("keydown", onKey);
      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("keydown", onKey);
      };
    } else if (wasMobileOpenRef.current) {
      wasMobileOpenRef.current = false;
      menuBtnRef.current?.focus();
    }
  }, [mobileOpen]);

  const renderSidebarLinks = (isCollapsed: boolean) => (
    <div className="flex flex-col h-full">
      <div
        className={`flex shrink-0 border-b border-emerald-950/[0.07] ${
          isCollapsed
            ? "flex-col items-center justify-center gap-2 py-3 px-2"
            : "h-[72px] flex-row items-center justify-between gap-2 px-4"
        }`}
      >
        <NavLink to="/" aria-label="Kembali ke Beranda Stunting Insight" className="shrink-0">
          <BrandLogo compact={isCollapsed} />
        </NavLink>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!isCollapsed}
          title={isCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
          aria-label={isCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
          className="hidden lg:inline-flex w-9 h-9 rounded-xl text-zinc-600 hover:bg-brand-100/80 hover:text-brand-900 items-center justify-center transition-colors shrink-0"
        >
          <SidebarSimple size={19} aria-hidden="true" />
        </button>
      </div>

      <div className={`flex-1 overflow-y-auto ${isCollapsed ? "p-3" : "p-3.5"}`}>
        {!isCollapsed && (
          <div className="text-[0.68rem] font-bold tracking-[0.14em] text-zinc-500 uppercase px-3 mt-1 mb-2">
            Workspace
          </div>
        )}
        <nav aria-label="Navigasi utama" className="space-y-1">
          {ANALYSIS_NAV.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={isCollapsed ? item.label : undefined}
                aria-label={item.label}
                className={`group relative flex items-center min-h-[44px] rounded-xl text-sm transition-all duration-200 ${
                  isCollapsed ? "justify-center px-0" : "gap-3 px-3.5"
                } ${
                  active
                    ? "text-brand-900 font-bold"
                    : "text-zinc-600 font-medium hover:bg-white/75 hover:text-zinc-950"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-100/95 via-brand-50/90 to-white/75 border border-brand-500/30 shadow-[0_6px_18px_-8px_rgba(46,158,91,0.45),inset_0_1px_0_rgba(255,255,255,0.9)]"
                    aria-hidden="true"
                  />
                )}
                {active && !isCollapsed && (
                  <span
                    className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-brand-500 shadow-[0_0_10px_rgba(46,158,91,0.85)] z-10"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  size={19}
                  weight={active ? "fill" : "regular"}
                  className={`relative z-10 shrink-0 transition-transform duration-200 ${
                    active ? "text-brand-700" : "group-hover:scale-105"
                  }`}
                  aria-hidden="true"
                />
                {!isCollapsed && <span className="relative z-10 truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="my-4 h-px bg-emerald-950/[0.07]" aria-hidden="true" />

        <nav aria-label="Navigasi beranda" className="space-y-1">
          <NavLink
            to="/"
            title={isCollapsed ? "Beranda" : undefined}
            aria-label="Beranda"
            className={`flex items-center min-h-[44px] rounded-xl text-sm font-medium text-zinc-600 hover:bg-white/75 hover:text-zinc-950 transition-colors ${
              isCollapsed ? "justify-center px-0" : "gap-3 px-3.5"
            }`}
          >
            <House size={19} className="shrink-0" aria-hidden="true" />
            {!isCollapsed && <span>Beranda</span>}
          </NavLink>
        </nav>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-glassy-dashboard text-zinc-950">
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      {/* Desktop Collapsible Frosted Glass Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 258 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="hidden lg:flex flex-col shrink-0 bg-white/72 backdrop-blur-2xl border-r border-white/85 shadow-[4px_0_30px_-16px_rgba(15,61,34,0.12)] sticky top-0 h-screen overflow-hidden z-30"
      >
        {renderSidebarLinks(collapsed)}
      </motion.aside>

      {/* Mobile Glass Slide-Over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[1050] bg-brand-950/35 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-[272px] max-w-[85vw] h-[100dvh] bg-white/92 backdrop-blur-2xl border-r border-white/90 p-3 flex flex-col shadow-2xl overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi"
            >
              <div className="flex justify-end mb-1">
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Tutup menu"
                  className="w-11 h-11 rounded-xl text-zinc-600 hover:bg-brand-100/70 hover:text-brand-900 flex items-center justify-center transition-colors"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              {renderSidebarLinks(false)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area (1 Precision Layout Spine Across All Feature Pages) */}
      <div className="flex-1 min-w-0 w-full flex flex-col overflow-x-clip">
        <header
          className={`sticky top-0 z-40 h-[64px] lg:h-[72px] px-4 sm:px-6 lg:px-8 flex items-center transition-all duration-200 border-b ${
            scrolled
              ? "bg-white/84 backdrop-blur-2xl border-emerald-950/[0.08] shadow-[0_8px_28px_-16px_rgba(15,61,34,0.14)]"
              : "bg-white/62 backdrop-blur-xl border-white/75"
          }`}
        >
          <div className="max-w-[1380px] w-full mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                ref={menuBtnRef}
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-expanded={mobileOpen}
                className="lg:hidden inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-full bg-white/90 border border-emerald-950/15 text-zinc-900 text-sm font-semibold hover:border-brand-500/50 transition-colors shrink-0"
              >
                <List size={18} weight="bold" aria-hidden="true" />
                <span>Menu</span>
              </button>
              <strong className="sm:hidden text-sm font-extrabold text-zinc-950 truncate">
                {pageTitle}
              </strong>
              <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-2 text-sm text-zinc-500 truncate">
                <span className="font-medium">Stunting Insight</span>
                <span className="text-zinc-300" aria-hidden="true">/</span>
                <strong className="text-zinc-950 font-bold">{pageTitle}</strong>
              </nav>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className={`flex-1 min-w-0 px-3.5 sm:px-6 lg:px-8 max-w-[1380px] w-full mx-auto ${
            location.pathname === "/asisten" ? "pt-3 pb-3 sm:pt-4 sm:pb-4" : "pt-5 sm:pt-6 pb-24 lg:pb-10"
          }`}
        >
          {children}
          {location.pathname !== "/asisten" && <SiteFooter disclaimer={disclaimer} />}
        </main>
      </div>
    </div>
  );
}
