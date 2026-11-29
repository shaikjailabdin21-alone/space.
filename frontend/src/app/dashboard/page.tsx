import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, CircleHelp, Eye, FileText, FolderKanban, Globe2, LayoutGrid, List, Plus, Search, Sparkles, WandSparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/stores/auth.store";
import { portfolioService, type Portfolio } from "@/services/portfolio.service";
import { PortfolioGrid } from "@/features/dashboard/portfolio-grid";

type Filter = "All" | "Published" | "Drafts";
export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [listView, setListView] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setPortfolios(await portfolioService.list()); }
    catch (cause) { setError(portfolioService.errorMessage(cause)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function toggle(portfolio: Portfolio) {
    const previous = portfolios;
    setPortfolios((items) => items.map((item) => item._id === portfolio._id ? { ...item, status: item.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" } : item));
    try { await portfolioService.togglePublish(portfolio._id); }
    catch (cause) { setPortfolios(previous); setError(portfolioService.errorMessage(cause)); }
  }
  async function remove(portfolio: Portfolio) {
    if (!window.confirm(`Delete “${portfolio.title}”? This action cannot be undone.`)) return;
    try { await portfolioService.remove(portfolio._id); setPortfolios((items) => items.filter((item) => item._id !== portfolio._id)); }
    catch (cause) { setError(portfolioService.errorMessage(cause)); }
  }
  const published = portfolios.filter((item) => item.status === "PUBLISHED").length;
  const drafts = portfolios.length - published;
  const visible = useMemo(() => portfolios.filter((item) => (filter === "All" || (filter === "Published" ? item.status === "PUBLISHED" : item.status === "DRAFT")) && `${item.title} ${item.description}`.toLowerCase().includes(search.toLowerCase())), [portfolios, filter, search]);
  return <motion.main className="dashboard-content" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35 }}>
    <section className="dashboard-hero"><div className="hero-orb hero-orb-one"/><div className="hero-orb hero-orb-two"/><div className="hero-copy"><span className="eyebrow"><Sparkles size={14}/> YOUR CREATIVE SPACE</span><h1>Your Creative Universe<br/>Starts <span>Here.</span></h1><p>Transform your skills, projects, and experiences into a remarkable digital presence.</p><div className="hero-actions"><Link className="primary-button hero-create" to="/dashboard/create"><Plus size={18}/> Create Portfolio <ArrowUpRight size={16}/></Link><Link className="secondary-button landing-button" to="/dashboard/templates">Explore Templates <ArrowRight size={16}/></Link></div></div><div className="hero-art" aria-hidden="true"><div className="art-ring ring-a"/><div className="art-ring ring-b"/><div className="art-core"><WandSparkles size={35}/></div><div className="art-float float-a"><Sparkles size={17}/></div><div className="art-float float-b"><FileText size={18}/></div><div className="art-caption">YOUR STORY, BEAUTIFULLY TOLD</div></div><div className="hero-greeting">Welcome back, <strong>{user?.name?.split(" ")[0] ?? "there"}</strong> <span>✦</span></div></section>
    {error && <div className="dashboard-error" role="alert">{error}<button onClick={() => void load()}>Try again</button></div>}
    <section className="stats-grid" aria-label="Portfolio statistics">
      <StatCard title="Total portfolios" value={loading ? "—" : portfolios.length} description="Your creative library" icon={<FolderKanban size={18}/>} accent="blue"/>
      <StatCard title="Published" value={loading ? "—" : published} description="Live for the world" icon={<Globe2 size={18}/>} accent="cyan"/>
      <StatCard title="Drafts" value={loading ? "—" : drafts} description="Ready when you are" icon={<FileText size={18}/>} accent="purple"/>
      <StatCard title="Portfolio views" value="—" description="Analytics coming soon" icon={<Eye size={18}/>} accent="pink"/>
    </section>
    <section className="dashboard-section collection-section"><div className="collection-heading"><div><span className="eyebrow">YOUR WORKSPACE</span><h2>Your Creative Collection</h2><p>Everything you’re building, all in one place.</p></div><div className="collection-tools"><label className="portfolio-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search portfolios…"/></label><div className="view-toggle"><button aria-label="Grid view" className={!listView ? "view-active" : ""} onClick={() => setListView(false)}><LayoutGrid size={16}/></button><button aria-label="List view" className={listView ? "view-active" : ""} onClick={() => setListView(true)}><List size={16}/></button></div></div></div>
      <div className="collection-filter">{(["All", "Published", "Drafts"] as Filter[]).map((item) => <button key={item} onClick={() => setFilter(item)} className={filter === item ? "filter-active" : ""}>{item}<span>{item === "All" ? portfolios.length : item === "Published" ? published : drafts}</span></button>)}<button className="sort-button">Recently updated <ChevronDown size={15}/></button></div>
      {loading ? <div className="dashboard-loading"><span className="loading-spinner"/>Loading your portfolios…</div> : <div className={listView ? "list-view" : ""}><PortfolioGrid portfolios={visible} onPublish={toggle} onDelete={remove}/></div>}
    </section>
    <section className="dashboard-lower"><div className="quick-card"><div className="section-heading"><div><span className="eyebrow">MAKE IT HAPPEN</span><h2>Quick actions</h2></div></div><div className="quick-actions"><QuickAction icon={<WandSparkles/>} title="Create with AI" note="Start a new portfolio" href="/dashboard/create"/><QuickAction icon={<LayoutGrid/>} title="Choose a template" note="Find your starting point" href="/dashboard/templates"/><QuickAction icon={<Plus/>} title="Import portfolio" note="Create and add your work" href="/dashboard/create"/><QuickAction icon={<CircleHelp/>} title="Customize profile" note="Update your details" href="/dashboard/settings"/></div></div><div className="progress-card"><span className="eyebrow">GETTING STARTED</span><h2>Your launch checklist</h2><p>A few steps to build your online presence.</p><div className="check-row"><span className="check-icon"><Check size={14}/></span><span>Set up your account</span><small>Done</small></div><div className="check-row"><span className="check-icon"><Check size={14}/></span><span>Create your first portfolio</span><small>{portfolios.length ? "Done" : "Next"}</small></div><div className="progress-track"><span style={{width: portfolios.length ? "100%" : "50%"}}/></div><Link to="/dashboard/create">Continue building <ArrowRight size={14}/></Link></div></section>
    <div className="tip-banner"><Sparkles size={18}/><p><strong>A little inspiration</strong> — Lead with your best work. A focused collection makes it easy for people to see what you do best.</p><Link to="/dashboard/templates">Browse templates <ArrowRight size={14}/></Link></div>
  </motion.main>;
}
function StatCard({ title, value, description, icon, accent }: { title: string; value: number | string; description: string; icon: React.ReactNode; accent: string }) { return <motion.div className={`stat-card stat-${accent}`} whileHover={{ y: -4 }} transition={{ duration: .18 }}><span className="stat-icon">{icon}</span><span className="stat-label">{title}</span><strong>{value}</strong><span className="stat-note">{description}</span></motion.div>; }
function QuickAction({ icon, title, note, href }: { icon: React.ReactNode; title: string; note: string; href: string }) { return <Link className="quick-action" to={href}><span className="quick-icon">{icon}</span><span><strong>{title}</strong><small>{note}</small></span><ArrowRight size={15}/></Link>; }
