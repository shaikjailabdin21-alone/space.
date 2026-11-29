"use client";

import { Link, useLocation, useNavigate } from "react-router-dom";
import { BarChart3, Bell, CircleUserRound, FilePlus2, FolderHeart, LayoutDashboard, LogOut, Menu, Settings, Sparkles, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useAuthStore } from "@/stores/auth.store";
import { authService } from "@/services/auth.service";

export function ProtectedRoute({ children, role }: { children: ReactNode; role?: "ADMIN" }) {
  const router = useNavigate();
  const { pathname } = useLocation();
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  const restoreSession = useAuthStore((state) => state.restoreSession);
  const setUser = useAuthStore((state) => state.setUser);
  const [checking, setChecking] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    restoreSession().then((currentUser) => {
      if (!active) return;
      if (!currentUser) router(`/login?next=${encodeURIComponent(pathname)}`, { replace: true });
      else if (role && currentUser.role !== role) router("/dashboard", { replace: true });
      setChecking(false);
    });
    return () => { active = false; };
  }, [pathname, role, router, restoreSession]);

  async function logout() {
    try { await authService.logout(); } finally {
      setUser(null);
      router("/login", { replace: true });
    }
  }

  if (checking || status === "unknown" || !user || (role && user.role !== role)) {
    return <main className="shell"><p className="muted" aria-live="polite">Checking your session…</p></main>;
  }
  const links = [
    ["Overview", "/dashboard", LayoutDashboard], ["My Portfolios", "/dashboard/portfolios", FolderHeart],
    ["Create Portfolio", "/dashboard/create", FilePlus2], ["Templates", "/dashboard/templates", Sparkles],
    ["Analytics", "/dashboard/analytics", BarChart3], ["Profile Settings", "/dashboard/settings", Settings],
  ] as const;
  return <div className="app-frame">
    <aside className={`app-sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <Link to="/dashboard" className="auth-brand"><span className="brand-mark"><Sparkles size={19} /></span><span className="brand-copy">FULNESSLABS<small>PORTFOLIO AI</small></span></Link>
      <div className="side-label">WORKSPACE</div><nav className="side-nav">{links.map(([label, href, Icon]) => <Link key={href} onClick={() => setMobileOpen(false)} className={`side-link ${pathname === href ? "side-link-active" : ""}`} to={href}><Icon size={18} />{label}{label === "Overview" && <span className="active-dot" />}</Link>)}</nav>
      <div className="sidebar-bottom"><div className="profile-chip"><span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span><span className="profile-copy"><strong>{user.name}</strong><small>Free account</small></span><CircleUserRound size={17} /></div><button type="button" className="side-link logout-link" onClick={logout}><LogOut size={18} />Log out</button></div>
    </aside>
    {mobileOpen && <button className="drawer-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <div className="app-main"><header className="topbar"><button className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X /> : <Menu />}</button><div className="topbar-context">Your workspace <span>/</span> <strong>{links.find((item) => item[1] === pathname)?.[0] ?? "Overview"}</strong></div><div className="topbar-tools"><label className="top-search"><span>⌕</span><input aria-label="Search" placeholder="Search anything…" /></label><span className="top-date">{new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date())}</span><button className="notification-button" aria-label="Notifications"><Bell size={18} /><i /></button><span className="avatar top-avatar">{user.name.slice(0, 1).toUpperCase()}</span></div></header><div className="page-content">{children}</div></div>
  </div>;
}
