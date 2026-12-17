import AccountGate from "./components/Account/AccountGate";
import { lazy, Suspense, useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { BookOpen, CalendarDays, UserRound } from "lucide-react";
import { useStudyStore } from "./store/useStudyStore";
import { useShallow } from "zustand/react/shallow";
import GoalsPanel from "./components/Goals/GoalsPanel";
import StudyCalendar from "./components/Calendar/StudyCalendar";
import PerformancePanel from "./components/Performance/PerformancePanel";
import StudyDock, { type Tool } from "./components/Dock/StudyDock";
import styles from "./App.module.css";
import { useVisualAsset } from "./hooks/useVisualAsset";
import WorkspaceHeader from "./components/Header/WorkspaceHeader";
import { useAppRoute } from "./hooks/useAppRoute";
import { appRoutes } from "./lib/appRoutes";
const ActivitiesPage = lazy(() => import("./pages/ActivitiesPage"));
const PlanningPage = lazy(() => import("./pages/PlanningPage"));
const StudyCyclePage = lazy(() => import("./pages/StudyCyclePage"));
const TrackingPage = lazy(() => import("./pages/TrackingPage"));
const BlogPage = lazy(() => import("./pages/BlogPage"));
const NotebooksPanel = lazy(() => import("./components/Tools/NotebooksPanel"));
const SiteSettingsMenu = lazy(
  () => import("./components/Tools/SiteSettingsMenu"),
);
export default function App() {
  return (
    <AccountGate>
      <StudyWorkspace />
    </AccountGate>
  );
}

function StudyWorkspace() {
  const { preferences, active } = useStudyStore(
    useShallow((state) => ({
      preferences: state.preferences,
      active: state.active,
    })),
  );
  const page = useAppRoute();
  const { url: wallpaper } = useVisualAsset("wallpaper");
  const [tool, setTool] = useState<Tool>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [centerTool, setCenterTool] = useState<"notebooks" | null>(null);
  const [notebookLaunch, setNotebookLaunch] = useState<{
    subjectId: string;
    destination: "records" | "notes";
  } | null>(null);
  const [startRequest, setStartRequest] = useState(0);
  const [requestedSubject, setRequestedSubject] = useState<string | undefined>(
    undefined,
  );
  const [mobile, setMobile] = useState("calendar");
  const [systemDark, setSystemDark] = useState(
    window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);
  useEffect(() => {
    const workspace = document.getElementById("lufano-workspace");
    if (!workspace) return;

    let topActivationEdge = 0;
    let bottomActivationEdge = window.innerHeight;
    let topMargin = 0;
    let bottomMargin = 0;
    let topRevealPending = false;
    let bottomRevealPending = false;
    let topHideTimer: ReturnType<typeof setTimeout> | undefined;
    let bottomHideTimer: ReturnType<typeof setTimeout> | undefined;
    let pointerFrame = 0;
    let latestPointerEvent: PointerEvent | null = null;
    const cancelHide = (side: "top" | "bottom") => {
      const timer = side === "top" ? topHideTimer : bottomHideTimer;
      if (timer) clearTimeout(timer);
      if (side === "top") topHideTimer = undefined;
      else bottomHideTimer = undefined;
    };
    const scheduleHide = (side: "top" | "bottom") => {
      if (side === "top" ? topHideTimer : bottomHideTimer) return;
      const timer = setTimeout(() => {
        const sidebar =
          side === "top"
            ? document.querySelector("#workspace-header:hover")
            : document.querySelector("#study-dock-area:hover");
        if (!sidebar) {
          workspace.dataset[
            side === "top" ? "edgeTopActive" : "edgeBottomActive"
          ] = "false";
          if (side === "top") topRevealPending = false;
          else bottomRevealPending = false;
        }
        if (side === "top") topHideTimer = undefined;
        else bottomHideTimer = undefined;
      }, 350);
      if (side === "top") topHideTimer = timer;
      else bottomHideTimer = timer;
    };
    const updateActivationMargins = () => {
      const bounds = workspace.getBoundingClientRect();
      const computedStyle = window.getComputedStyle(workspace);
      topMargin = Number.parseFloat(computedStyle.paddingTop) || 0;
      bottomMargin = Number.parseFloat(computedStyle.paddingBottom) || 0;
      topActivationEdge = bounds.top + Math.min(topMargin, 8);
      bottomActivationEdge = bounds.bottom - Math.min(bottomMargin, 8);
    };
    const updateEdgeReveal = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (
        !window.matchMedia(
          "(hover: hover) and (pointer: fine) and (min-width: 761px)",
        ).matches
      ) {
        workspace.dataset.edgeTopActive = "true";
        workspace.dataset.edgeBottomActive = "true";
        workspace.style.setProperty("--top-edge-glow", "0");
        workspace.style.setProperty("--bottom-edge-glow", "0");
        return;
      }
      const topProximity = Math.max(
        0,
        Math.min(
          1,
          (topActivationEdge - event.clientY) / Math.min(topMargin, 8),
        ),
      );
      const bottomProximity = Math.max(
        0,
        Math.min(
          1,
          (event.clientY - bottomActivationEdge) / Math.min(bottomMargin, 8),
        ),
      );

      const target = event.target;
      const overHeader =
        target instanceof Element && !!target.closest("#workspace-header");
      const overDock =
        target instanceof Element && !!target.closest("#study-dock-area");
      const header = document.getElementById("workspace-header");
      const dock = document.getElementById("study-dock-area");
      const topSidebarEnd =
        workspace.getBoundingClientRect().top +
        topMargin +
        (header?.getBoundingClientRect().height ?? 0);
      const bottomSidebarStart =
        workspace.getBoundingClientRect().bottom -
        bottomMargin -
        (dock?.getBoundingClientRect().height ?? 0);
      if (event.clientY <= topActivationEdge) topRevealPending = true;
      if (overHeader || event.clientY > topSidebarEnd)
        topRevealPending = false;
      if (event.clientY >= bottomActivationEdge) bottomRevealPending = true;
      if (overDock || event.clientY < bottomSidebarStart)
        bottomRevealPending = false;
      const topActive =
        event.clientY <= topActivationEdge ||
        overHeader ||
        topRevealPending ||
        (topHideTimer !== undefined &&
          workspace.dataset.edgeTopActive === "true");
      const bottomActive =
        event.clientY >= bottomActivationEdge ||
        overDock ||
        bottomRevealPending ||
        (bottomHideTimer !== undefined &&
          workspace.dataset.edgeBottomActive === "true");
      if (event.clientY <= topActivationEdge || overHeader)
        cancelHide("top");
      if (event.clientY >= bottomActivationEdge || overDock)
        cancelHide("bottom");
      workspace.dataset.edgeTopActive = String(topActive);
      workspace.dataset.edgeBottomActive = String(bottomActive);
      workspace.style.setProperty("--top-edge-glow", String(topProximity));
      workspace.style.setProperty(
        "--bottom-edge-glow",
        String(bottomProximity),
      );
    };
    const hideEdgeBars = () => {
      scheduleHide("top");
      scheduleHide("bottom");
      workspace.style.setProperty("--top-edge-glow", "0");
      workspace.style.setProperty("--bottom-edge-glow", "0");
    };
    const queueEdgeReveal = (event: PointerEvent) => {
      latestPointerEvent = event;
      if (pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0;
        if (latestPointerEvent) updateEdgeReveal(latestPointerEvent);
      });
    };
    const header = document.getElementById("workspace-header");
    const dock = document.getElementById("study-dock-area");
    const hideTopSidebar = () => {
      scheduleHide("top");
    };
    const hideBottomSidebar = () => {
      scheduleHide("bottom");
    };

    workspace.dataset.edgeTopActive = "false";
    workspace.dataset.edgeBottomActive = "false";
    workspace.style.setProperty("--top-edge-glow", "0");
    workspace.style.setProperty("--bottom-edge-glow", "0");
    updateActivationMargins();
    window.addEventListener("resize", updateActivationMargins, {
      passive: true,
    });
    window.addEventListener("pointermove", queueEdgeReveal, {
      passive: true,
    });
    workspace.addEventListener("pointerleave", hideEdgeBars);
    header?.addEventListener("pointerleave", hideTopSidebar);
    dock?.addEventListener("pointerleave", hideBottomSidebar);
    return () => {
      cancelHide("top");
      cancelHide("bottom");
      if (pointerFrame) cancelAnimationFrame(pointerFrame);
      window.removeEventListener("resize", updateActivationMargins);
      window.removeEventListener("pointermove", queueEdgeReveal);
      workspace.removeEventListener("pointerleave", hideEdgeBars);
      header?.removeEventListener("pointerleave", hideTopSidebar);
      dock?.removeEventListener("pointerleave", hideBottomSidebar);
    };
  }, []);
  function openNotebookDestination(
    subjectId: string,
    destination: "records" | "notes",
  ) {
    setNotebookLaunch({ subjectId, destination });
    setTool(null);
    setCenterTool("notebooks");
    setMobile("calendar");
  }
  const dark =
    preferences.theme === "dark" ||
    (preferences.theme === "auto" && systemDark);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.dataset.wallpaper = preferences.wallpaper;
    document.documentElement.dataset.reduceMotion = String(
      preferences.reduceMotion,
    );
  }, [dark, preferences]);
  function openTool(value: Tool) {
    if (value === "settings") {
      setTool(null);
      setCenterTool(null);
      setSettingsOpen(true);
      setMobile("calendar");
      return;
    }
    if (value === "notebooks") {
      setTool(null);
      setNotebookLaunch(null);
      setCenterTool("notebooks");
      setMobile("calendar");
      return;
    }
    setCenterTool(null);
    setTool(value);
    if (value) setMobile("performance");
  }
  function requestStudy(subjectId?: string) {
    window.location.hash = "/";
    setRequestedSubject(subjectId);
    setStartRequest((current) => current + 1);
    setMobile("calendar");
  }
  useEffect(() => {
    document.title = `${appRoutes.find((route) => route.id === page)?.label || "Página não encontrada"} · Espaço de Estudo Lufano`;
  }, [page]);
  return (
    <MotionConfig reducedMotion={preferences.reduceMotion ? "always" : "user"}>
      <div
        id="lufano-workspace"
        className={styles.workspace}
        data-studying={!!active}
      >
        <div
          className={styles.edgeIndicator}
          data-edge="top"
          aria-hidden="true"
        />
        <div
          className={styles.edgeIndicator}
          data-edge="bottom"
          aria-hidden="true"
        />
        <div
          className={styles.wallpaper}
          aria-hidden="true"
          data-custom={!!wallpaper}
          data-desk={preferences.wallpaper === "desk"}
        >
          {(wallpaper || preferences.wallpaper === "desk") && (
            <img
              className={styles.wallpaperPhoto}
              src={wallpaper || "/images/study-desk-wallpaper.jpg"}
              alt=""
            />
          )}
          <div />
          <div />
          <div />
        </div>
        <div
          id="active-study-route-slot"
          className={styles.activeStudyRouteSlot}
          hidden={page === "home"}
          aria-live="polite"
        />
        <WorkspaceHeader
          page={page}
        />
        <div
          id="workspace-dashboard-shell"
          className={styles.dashboardShell}
          hidden={page !== "home"}
        >
          <nav
            id="mobile-panel-navigation"
            className={styles.mobileTabs}
            aria-label="Painéis"
          >
            {[
              { id: "goals", label: "Matérias", icon: BookOpen },
              { id: "calendar", label: "Calendário", icon: CalendarDays },
              { id: "performance", label: "Meu progresso", icon: UserRound },
            ].map(({ id, label, icon: Icon }) => (
              <button
                id={`mobile-panel-${id}`}
                key={id}
                aria-pressed={mobile === id}
                onClick={() => {
                  setMobile(id);
                  if (id === "performance") setTool(null);
                }}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </nav>
          <main
            id="dashboard-three-columns"
            className={styles.dashboard}
            data-center-tool-expanded={centerTool === "notebooks"}
          >
            <div
              className={styles.left}
              data-mobile-visible={mobile === "goals"}
            >
              <GoalsPanel />
            </div>
            <div
              className={styles.center}
              data-mobile-visible={mobile === "calendar"}
            >
              {centerTool === "notebooks" ? (
                <div
                  id="workspace-notebook-center"
                  className={styles.centerToolPage}
                >
                  <Suspense
                    fallback={
                      <p className="empty-state" role="status">
                        Abrindo seus cadernos…
                      </p>
                    }
                  >
                <NotebooksPanel
                  initialSubjectId={notebookLaunch?.subjectId}
                  initialDestination={notebookLaunch?.destination}
                  onClose={() => {
                    setCenterTool(null);
                    setNotebookLaunch(null);
                  }}
                />
                  </Suspense>
                </div>
              ) : (
                <StudyCalendar onOpenNotebook={openNotebookDestination} />
              )}
              <StudyDock
                tool={settingsOpen ? "settings" : (centerTool ?? tool)}
                onTool={openTool}
                homePage={page === "home"}
                startRequest={startRequest}
                requestedSubject={requestedSubject}
              />
            </div>
            <div
              className={styles.right}
              data-mobile-visible={mobile === "performance"}
              data-tool-expanded={tool === "audio" || tool === "flashcards"}
            >
              <div className={styles.contextWrapper}>
                <PerformancePanel
                  onSettings={() => openTool("settings")}
                  tool={tool}
                  onCloseTool={() => setTool(null)}
                  onStudy={() => requestStudy()}
                  onOpenNotebook={openNotebookDestination}
                />
              </div>
            </div>
          </main>
        </div>
        <Suspense
          fallback={
            <p className="empty-state" role="status">
              Abrindo página…
            </p>
          }
        >
          {page === "activities" ? (
            <ActivitiesPage onStudy={() => requestStudy()} />
          ) : page === "planning" ? (
            <PlanningPage />
          ) : page === "cycle" ? (
            <StudyCyclePage onStudy={requestStudy} />
          ) : page === "tracking" ? (
            <TrackingPage onStudy={() => requestStudy()} />
          ) : page === "blog" ? (
            <BlogPage />
          ) : page === "not-found" ? (
            <main id="workspace-not-found" className="empty-state">
              <h1>Página não encontrada</h1>
              <a href="#/">Voltar ao início</a>
            </main>
          ) : null}
        </Suspense>
        <Suspense fallback={null}>
          {settingsOpen && (
            <SiteSettingsMenu onClose={() => setSettingsOpen(false)} />
          )}
        </Suspense>
      </div>
    </MotionConfig>
  );
}
