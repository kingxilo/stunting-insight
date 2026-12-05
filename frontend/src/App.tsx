import { Suspense, lazy, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { api } from "./lib/api";
import { AppShell } from "./components/AppShell";
import { FloatingChatbot } from "./components/FloatingChatbot";
import { SkeletonCard } from "./components/MotionPrimitives";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const ExplorationPage = lazy(() => import("./pages/ExplorationPage"));
const ModelPage = lazy(() => import("./pages/ModelPage"));
const PredictionPage = lazy(() => import("./pages/PredictionPage"));
const AssistantPage = lazy(() => import("./pages/AssistantPage"));

const DOCUMENT_TITLES: Record<string, string> = {
  "/": "Stunting Insight: Perbandingan Naive Bayes & SVM untuk Klasifikasi Stunting",
  "/dashboard": "Dashboard | Stunting Insight",
  "/eksplorasi": "Eksplorasi Data | Stunting Insight",
  "/model": "Perbandingan Model | Stunting Insight",
  "/prediksi": "Prediksi Teks | Stunting Insight",
  "/asisten": "Asisten AI | Stunting Insight",
};

function PageLoader() {
  return (
    <div className="space-y-4 py-6" role="status" aria-live="polite">
      <SkeletonCard className="h-28" label="Memuat halaman..." />
      <div className="grid md:grid-cols-2 gap-4">
        <SkeletonCard className="h-52" label="Menyiapkan visualisasi..." />
        <SkeletonCard className="h-52" label="Menyiapkan metrik..." />
      </div>
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  const [disclaimer, setDisclaimer] = useState<string | undefined>(undefined);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    document.title = DOCUMENT_TITLES[location.pathname] || DOCUMENT_TITLES["/"];
  }, [location.pathname]);

  useEffect(() => {
    void api
      .getOverview()
      .then((ov) => setDisclaimer(ov.app?.disclaimer))
      .catch(() => undefined);
  }, []);

  const isLanding = location.pathname === "/";

  const routeElement = (
    <Suspense fallback={<PageLoader />}>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/eksplorasi" element={<ExplorationPage />} />
          <Route path="/model" element={<ModelPage />} />
          <Route path="/prediksi" element={<PredictionPage />} />
          <Route path="/asisten" element={<AssistantPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </Suspense>
  );

  return (
    <>
      {isLanding ? (
        routeElement
      ) : (
        <AppShell disclaimer={disclaimer}>
          {routeElement}
        </AppShell>
      )}

      <FloatingChatbot />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </MotionConfig>
  );
}
