import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { api, setOnUnauthorized, tokenStore } from './api';
import type { User } from './types';
import { Spinner } from './ui';
import AuthPage from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Calendar from './pages/Calendar';
import Posts from './pages/Posts';
import Businesses from './pages/Businesses';
import Analytics from './pages/Analytics';
import PlanPage from './pages/Plan';

interface AuthCtx { user: User; setUser: (u: User) => void; logout: () => void }
const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);
export const useAuth = () => useContext(Ctx);

const NAV = [
  ['/', '🏠', 'Dashboard'], ['/calendar', '📅', 'Calendar'], ['/posts', '📝', 'Posts'],
  ['/businesses', '🏪', 'Businesses'], ['/analytics', '📊', 'Analytics'], ['/plan', '💳', 'Plan'],
] as const;

function Layout({ user, setUser, logout }: AuthCtx) {
  return (
    <Ctx.Provider value={{ user, setUser, logout }}>
      <div className="min-h-screen md:flex">
        <aside className="hidden md:flex md:w-60 shrink-0 flex-col bg-brand-dark text-white p-4 gap-1 sticky top-0 h-screen">
          <div className="text-xl font-extrabold mb-6 px-2">📅 PostPlan</div>
          {NAV.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-white/15' : 'hover:bg-white/10'}`}>{icon} {label}</NavLink>
          ))}
          <div className="mt-auto text-sm border-t border-white/20 pt-3">
            <div className="font-semibold truncate">{user.name}</div>
            <div className="text-white/70 text-xs truncate">{user.email}</div>
            <div className="mt-1 inline-block rounded-full bg-gold text-ink text-xs font-bold px-2 py-0.5">{user.plan === 'pro' ? 'PRO' : 'FREE'}</div>
            <button onClick={logout} className="block mt-3 text-white/80 hover:text-white underline text-xs">Log out</button>
          </div>
        </aside>
        <header className="md:hidden flex items-center justify-between bg-brand-dark text-white px-4 py-3">
          <span className="font-extrabold">📅 PostPlan</span>
          <button onClick={logout} className="text-xs underline">Log out</button>
        </header>
        <main className="flex-1 min-w-0 p-4 md:p-8 pb-24 md:pb-8 max-w-5xl w-full mx-auto"><Outlet /></main>
        <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-line flex justify-around py-1 z-40" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          {NAV.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center text-[10px] px-2 py-1 ${isActive ? 'text-brand font-bold' : 'text-mute'}`}>
              <span className="text-lg">{icon}</span>{label}
            </NavLink>
          ))}
        </nav>
      </div>
    </Ctx.Provider>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined); // undefined = still checking
  const navigate = useNavigate();
  const logout = useCallback(() => { tokenStore.clear(); setUser(null); navigate('/login'); }, [navigate]);

  useEffect(() => {
    setOnUnauthorized(() => { tokenStore.clear(); setUser(null); });
    if (!tokenStore.get()) { setUser(null); return; }
    api<{ user: User }>('/auth/me').then((r) => setUser(r.user)).catch(() => { tokenStore.clear(); setUser(null); });
  }, []);

  if (user === undefined) return <Spinner />;
  const onAuth = (token: string, u: User) => { tokenStore.set(token); setUser(u); navigate('/'); };
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <AuthPage mode="login" onAuth={onAuth} />} />
      <Route path="/register" element={user ? <Navigate to="/" /> : <AuthPage mode="register" onAuth={onAuth} />} />
      <Route element={user ? <Layout user={user} setUser={setUser} logout={logout} /> : <Navigate to="/login" replace />}>
        <Route index element={<Dashboard />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="posts" element={<Posts />} />
        <Route path="businesses" element={<Businesses />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="plan" element={<PlanPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
