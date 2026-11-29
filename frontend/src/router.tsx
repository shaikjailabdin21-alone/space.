import { lazy, Suspense, useEffect, useState } from "react";
import { Route, Routes, useParams } from "react-router-dom";
import { apiClient } from "@/services/auth.service";
import { PortfolioRenderer } from "@/features/portfolio/portfolio-renderer";
import { ProtectedRoute } from "@/features/authentication/protected-route";

const Home = lazy(() => import("@/app/(public)/page"));
const Features = lazy(() => import("@/app/(public)/features/page"));
const Templates = lazy(() => import("@/app/(public)/templates/page"));
const Pricing = lazy(() => import("@/app/(public)/pricing/page"));
const About = lazy(() => import("@/app/(public)/about/page"));
const Login = lazy(() => import("@/app/(auth)/login/page"));
const Register = lazy(() => import("@/app/(auth)/register/page"));
const Dashboard = lazy(() => import("@/app/dashboard/page"));
const Create = lazy(() => import("@/app/dashboard/create/page"));
const Portfolios = lazy(() => import("@/app/dashboard/portfolios/page"));
const Analytics = lazy(() => import("@/app/dashboard/analytics/page"));
const DashboardTemplates = lazy(() => import("@/app/dashboard/templates/page"));
const Settings = lazy(() => import("@/app/dashboard/settings/page"));
const Admin = lazy(() => import("@/app/admin/page"));
const AdminUsers = lazy(() => import("@/app/admin/users/page"));
const AdminPortfolios = lazy(() => import("@/app/admin/portfolios/page"));
const AdminAnalytics = lazy(() => import("@/app/admin/analytics/page"));
const NotFound = lazy(() => import("@/app/not-found"));

function PublicPortfolio() {
  const { username } = useParams();
  return <PublicPortfolioLookup slug={username || ""} />;
}

function PublicPortfolioLookup({ slug }: { slug: string }) {
  const [portfolio,setPortfolio]=useState<any>(null); const [state,setState]=useState<"loading"|"ready"|"missing">("loading");
  useEffect(()=>{let active=true;setState("loading");setPortfolio(null);apiClient.get(`/portfolios/public/${encodeURIComponent(slug)}`).then(r=>{if(active){setPortfolio(r.data.data.portfolio);setState("ready")}}).catch(()=>{if(active)setState("missing")});return()=>{active=false}},[slug]);
  if(state==="ready") return <PortfolioRenderer portfolio={portfolio}/>;
  return <main className="public-not-found"><h1>{state==="loading"?"Loading portfolio…":"Portfolio not found"}</h1>{state==="missing"&&<p>This portfolio is unavailable or has not been published.</p>}</main>;
}

function PortfolioPreview() {
  const { id } = useParams();
  const [portfolio, setPortfolio] = useState<any>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  useEffect(() => {
    let active = true;
    if (!id || !/^[a-f\d]{24}$/i.test(id)) { setPortfolio(null); setState("missing"); return; }
    setState("loading"); setPortfolio(null);
    apiClient.get(`/portfolios/${encodeURIComponent(id)}`).then((r) => {
      if (active) { setPortfolio(r.data.data.portfolio); setState("ready"); }
    }).catch(() => { if (active) setState("missing"); });
    return () => { active = false; };
  }, [id]);
  if (state === "ready" && portfolio) return <PortfolioRenderer portfolio={portfolio} />;
  return <main className="public-not-found" role={state === "missing" ? "alert" : undefined}><h1>{state === "loading" ? "Loading portfolio preview…" : "Portfolio preview unavailable"}</h1>{state === "missing" && <p>We couldn’t load this portfolio. Return to the dashboard and try again.</p>}</main>;
}

function SubdomainPortfolio() {
  const host = window.location.hostname.toLowerCase();
  const slug = host.endsWith(".fullnesslabs.online") ? host.slice(0, -".fullnesslabs.online".length) : "";
  if (!slug || slug === "www" || slug.includes(".")) return <NotFound />;
  return <PublicPortfolioLookup slug={slug} />;
}

function Guard({ children, role }: { children: React.ReactNode; role?: "ADMIN" }) {
  return <ProtectedRoute role={role}>{children}</ProtectedRoute>;
}

export default function App() {
  const host=window.location.hostname.toLowerCase();
  const isPortfolioSubdomain=host.endsWith(".fullnesslabs.online")&&!(["www","api"].includes(host.slice(0,-".fullnesslabs.online".length)));
  if(isPortfolioSubdomain) return <Suspense fallback={<main className="public-not-found"><p>Loading portfolio…</p></main>}><SubdomainPortfolio/></Suspense>;
  return <Suspense fallback={<main className="shell"><p className="muted">Loading…</p></main>}><Routes>
    <Route path="/" element={<Home />} /><Route path="/features" element={<Features />} />
    <Route path="/templates" element={<Templates />} /><Route path="/pricing" element={<Pricing />} /><Route path="/about" element={<About />} />
    <Route path="/login" element={<Login />} /><Route path="/register" element={<Register />} />
    <Route path="/dashboard" element={<Guard><Dashboard /></Guard>} />
    <Route path="/dashboard/create" element={<Guard><Create /></Guard>} />
    <Route path="/dashboard/portfolios/:id/edit" element={<Guard><Create /></Guard>} />
    <Route path="/dashboard/portfolios/:id/preview" element={<Guard><PortfolioPreview /></Guard>} />
    <Route path="/dashboard/portfolios" element={<Guard><Portfolios /></Guard>} />
    <Route path="/dashboard/analytics" element={<Guard><Analytics /></Guard>} />
    <Route path="/dashboard/templates" element={<Guard><DashboardTemplates /></Guard>} />
    <Route path="/dashboard/settings" element={<Guard><Settings /></Guard>} />
    <Route path="/admin" element={<Guard role="ADMIN"><Admin /></Guard>} />
    <Route path="/admin/users" element={<Guard role="ADMIN"><AdminUsers /></Guard>} />
    <Route path="/admin/portfolios" element={<Guard role="ADMIN"><AdminPortfolios /></Guard>} />
    <Route path="/admin/analytics" element={<Guard role="ADMIN"><AdminAnalytics /></Guard>} />
    <Route path="/portfolio/:username" element={<PublicPortfolio />} /><Route path="*" element={<NotFound />} />
  </Routes></Suspense>;
}
