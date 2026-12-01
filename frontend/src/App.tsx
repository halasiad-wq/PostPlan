import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  Link,
} from "react-router-dom";
import {
  LayoutDashboard,
  CalendarDays,
  FileText,
  Store,
  PanelsTopLeft,
  Images,
  ChartNoAxesCombined,
  Users,
  CreditCard,
  Settings,
  ShieldCheck,
  History,
  Bell,
  LogOut,
  Menu,
} from "lucide-react";
import { api, clearSession, setOnUnauthorized } from "./api";
import type { User } from "./types";
import { LanguageSwitch, useLanguage } from "./i18n";
import { Logo } from "./brand";
import { Spinner, ErrorState, message, useToast } from "./ui";
import AuthPage from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Calendar from "./pages/Calendar";
import Posts from "./pages/Posts";
import Businesses from "./pages/Businesses";
import Analytics from "./pages/Analytics";
import PlanPage from "./pages/Plan";
import { TeamPage, ActivityPage, NotificationsPage } from "./pages/Workspace";
import SettingsPage from "./pages/Settings";
import AdminPage from "./pages/Admin";
import MediaPage from "./pages/Media";
import TemplatesPage from "./pages/Templates";
import { Landing, InfoPage } from "./pages/Public";
interface AuthCtx {
  user: User;
  setUser: (u: User) => void;
  logout: () => void;
  refresh: () => Promise<void>;
  canWrite: boolean;
  isOwner: boolean;
}
const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);
const NAV = [
  ["/", "Overview", LayoutDashboard],
  ["/calendar", "Calendar", CalendarDays],
  ["/posts", "Content", FileText],
  ["/businesses", "Brands", Store],
  ["/templates", "Templates", PanelsTopLeft],
  ["/media", "Media library", Images],
  ["/analytics", "Performance", ChartNoAxesCombined],
  ["/team", "Team", Users],
  ["/plan", "Subscription", CreditCard],
  ["/activity", "Activity", History],
  ["/settings", "Settings", Settings],
] as const;
function Layout({
  user,
  setUser,
  logout,
  refresh,
}: Pick<AuthCtx, "user" | "setUser" | "logout" | "refresh">) {
  const { t } = useLanguage();
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const isOwner = user.role === "owner",
    admin = user.role === "admin",
    canWrite =
      ["owner", "editor"].includes(user.role) &&
      user.workspaceStatus !== "suspended";
  const nav = admin
    ? ([
        ["/admin", "Platform", ShieldCheck],
        ["/activity", "Activity", History],
        ["/settings", "Settings", Settings],
      ] as const)
    : NAV.filter((x) => !["/team", "/plan"].includes(x[0]) || isOwner);
  const current =
    nav.find((x) => x[0] === location.pathname)?.[1] || "Overview";
  useEffect(() => {
    document.title = `${t(current)} · PostPlan`;
  }, [current, t]);
  return (
    <Ctx.Provider value={{ user, setUser, logout, refresh, canWrite, isOwner }}>
      <a href="#main" className="sr-only">
        {t("Content")}
      </a>
      <div
        className={"mobile-scrim " + (menu ? "show" : "")}
        onClick={() => setMenu(false)}
      />
      <aside className={"sidebar " + (menu ? "open" : "")}>
        <Link to={admin ? "/admin" : "/"}>
          <Logo />
        </Link>
        <div className="nav-label">{t(admin ? "Platform" : "Workspace")}</div>
        <nav className="side-nav" aria-label={t("Workspace")}>
          {nav.map(([path, label, Icon]) => (
            <NavLink
              to={path}
              end
              key={path}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <Icon size={19} />
              {t(label)}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="workspace-mini">
            <span className="avatar">
              {(user.workspaceName || user.name).slice(0, 2).toUpperCase()}
            </span>
            <div>
              <strong>{user.workspaceName || t("Administrator")}</strong>
              <small>
                {admin
                  ? t("Platform")
                  : t(
                      user.plan === "free"
                        ? "Free"
                        : user.plan === "pro"
                          ? "Pro"
                          : "Studio",
                    ) +
                    " · " +
                    t(user.role)}
              </small>
            </div>
          </div>
          <button className="signout" onClick={logout}>
            <LogOut size={17} />
            {t("Sign out")}
          </button>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            onClick={() => setMenu(!menu)}
            aria-label={t("Workspace")}
            aria-expanded={menu}
          >
            <Menu size={21} />
          </button>
          <div className="breadcrumb">
            PostPlan <span>/ {t(current)}</span>
          </div>
          <div className="top-actions">
            <LanguageSwitch />
            <Link
              to="/notifications"
              aria-label={t("Notifications")}
              className="icon-button"
            >
              <Bell size={19} />
            </Link>
            <div className="user-mini">
              <span className="avatar">
                {user.name
                  .split(" ")
                  .map((x) => x[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <div>
                <strong>{user.name}</strong>
                <small>{t(user.role)}</small>
              </div>
            </div>
          </div>
        </header>
        <main id="main" className="main-content">
          {!admin &&
            user.workspaceStatus &&
            user.workspaceStatus !== "approved" && (
              <div className="notice" role="status">
                {t(
                  user.workspaceStatus === "pending"
                    ? "Your workspace is waiting for platform approval. You can prepare drafts while it is reviewed."
                    : user.workspaceStatus === "suspended"
                      ? "This workspace is suspended. Your content is available to read. Contact the platform administrator."
                      : "Your workspace application was rejected. Check Settings for the review note and resubmit.",
                )}
              </div>
            )}
          <Outlet />
        </main>
      </div>
    </Ctx.Provider>
  );
}
export function OwnerOnly({ children }: { children: React.ReactNode }) {
  const { isOwner } = useAuth();
  const { t } = useLanguage();
  return isOwner ? (
    <>{children}</>
  ) : (
    <div className="empty">
      <ShieldCheck size={30} />
      <h2>{t("No access")}</h2>
      <p>{t("This page is available to the workspace owner.")}</p>
    </div>
  );
}
export default function App() {
  const location = useLocation();
  const [user, setUser] = useState<User | null | undefined>(),
    [error, setError] = useState("");
  const navigate = useNavigate();
  const toast = useToast();
  const refresh = useCallback(async () => {
    const r = await api("/auth/session");
    setUser(r.user);
  }, []);
  useEffect(() => {
    clearSession();
    setOnUnauthorized(() => setUser(null));
    refresh().catch((e) => setError(message(e)));
    return () => setOnUnauthorized(() => {});
  }, [refresh]);
  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
      clearSession();
      setUser(null);
      navigate("/login");
    } catch (e) {
      toast("err", message(e));
    }
  };
  const onAuth = async () => {
    const r = await api("/auth/me");
    setUser(r.user);
    navigate(r.user.role === "admin" ? "/admin" : "/");
  };
  if (error)
    return (
      <ErrorState
        error={error}
        retry={() => {
          setError("");
          refresh().catch((e) => setError(message(e)));
        }}
      />
    );
  if (user === undefined) return <Spinner />;
  const home = user?.role === "admin" ? "/admin" : "/";
  return (
    <Routes>
      <Route path="/welcome" element={<Landing signedIn={!!user} />} />
      <Route path="/privacy" element={<InfoPage kind="privacy" />} />
      <Route path="/terms" element={<InfoPage kind="terms" />} />
      <Route path="/help" element={<InfoPage kind="help" />} />
      {["login", "register", "join", "recover"].map((path) => (
        <Route
          key={path}
          path={"/" + path}
          element={
            user ? (
              <Navigate to={home} replace />
            ) : (
              <AuthPage mode={path as any} onAuth={onAuth} />
            )
          }
        />
      ))}
      <Route
        element={
          user ? (
            <Layout
              user={user}
              setUser={setUser}
              logout={logout}
              refresh={refresh}
            />
          ) : location.pathname === "/" ? (
            <Outlet />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      >
        <Route
          index
          element={
            user?.role === "admin" ? (
              <Navigate to="/admin" replace />
            ) : user ? (
              <Dashboard />
            ) : (
              <Landing signedIn={false} />
            )
          }
        />
        <Route path="calendar" element={<Calendar />} />
        <Route path="posts" element={<Posts />} />
        <Route path="businesses" element={<Businesses />} />
        <Route path="templates" element={<TemplatesPage />} />
        <Route path="media" element={<MediaPage />} />
        <Route path="analytics" element={<Analytics />} />
        <Route
          path="team"
          element={
            <OwnerOnly>
              <TeamPage />
            </OwnerOnly>
          }
        />
        <Route
          path="plan"
          element={
            <OwnerOnly>
              <PlanPage />
            </OwnerOnly>
          }
        />
        <Route path="activity" element={<ActivityPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route
          path="admin"
          element={
            user?.role === "admin" ? <AdminPage /> : <Navigate to="/" replace />
          }
        />
      </Route>
      <Route
        path="*"
        element={<Navigate to={user ? home : "/welcome"} replace />}
      />
    </Routes>
  );
}
