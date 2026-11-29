import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Search, LayoutGrid, List, Copy, BriefcaseBusiness } from "lucide-react";
import { PortfolioGrid } from "@/features/dashboard/portfolio-grid";
import { portfolioService, type Portfolio } from "@/services/portfolio.service";

export default function PortfoliosPage() {
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query,setQuery]=useState(""); const [filter,setFilter]=useState("ALL"); const [sort,setSort]=useState("recent"); const [list,setList]=useState(false);
  const shown=useMemo(()=>portfolios.filter(p=>(filter==="ALL"||p.status===filter)&&`${p.title} ${p.description} ${p.template}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==="name"?a.title.localeCompare(b.title):Date.parse(b.updatedAt)-Date.parse(a.updatedAt)),[portfolios,query,filter,sort]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPortfolios(await portfolioService.list());
    } catch (cause) {
      setError(portfolioService.errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function toggle(portfolio: Portfolio) {
    const previous = portfolios;
    setPortfolios((items) => items.map((item) => item._id === portfolio._id
      ? { ...item, status: item.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" }
      : item));
    try {
      const updated = await portfolioService.togglePublish(portfolio._id);
      setPortfolios((items) => items.map((item) => item._id === portfolio._id ? updated : item));
    } catch (cause) {
      setPortfolios(previous);
      setError(portfolioService.errorMessage(cause));
    }
  }

  async function remove(portfolio: Portfolio) {
    if (!window.confirm(`Delete “${portfolio.title}”? This action cannot be undone.`)) return;
    try {
      await portfolioService.remove(portfolio._id);
      setPortfolios((items) => items.filter((item) => item._id !== portfolio._id));
    } catch (cause) {
      setError(portfolioService.errorMessage(cause));
    }
  }

  return <main className="dashboard-main"><div className="dashboard-content">
    <div className="dashboard-welcome portfolio-page-header">
      <div className="portfolio-header-copy"><Link className="subtle-link" to="/dashboard"><ArrowLeft size={15} /> Dashboard</Link><div className="portfolio-header-title"><span className="portfolio-header-icon"><BriefcaseBusiness size={22}/></span><div><h1>My Portfolios</h1><p>Manage, customize and publish your professional portfolios.</p></div></div></div>
      <Link className="primary-button dashboard-create-button" to="/dashboard/create"><Plus size={17} /> Create new portfolio</Link>
    </div>
    {error && <div className="dashboard-error" role="alert">{error}<button onClick={() => void load()}>Try again</button></div>}
    <section className="stats-grid"><article className="stat-card"><span className="stat-label">Total portfolios</span><strong>{portfolios.length}</strong></article><article className="stat-card"><span className="stat-label">Published</span><strong>{portfolios.filter(p=>p.status==="PUBLISHED").length}</strong></article><article className="stat-card"><span className="stat-label">Drafts</span><strong>{portfolios.filter(p=>p.status==="DRAFT").length}</strong></article><article className="stat-card"><span className="stat-label">Portfolio views</span><strong>—</strong><span className="stat-note">Analytics will appear when visitor tracking is available</span></article></section>
    <div className="portfolio-toolbar"><label className="portfolio-search"><Search size={16}/><input aria-label="Search portfolios" placeholder="Search portfolios" value={query} onChange={e=>setQuery(e.target.value)}/></label><select aria-label="Filter portfolios" value={filter} onChange={e=>setFilter(e.target.value)}><option value="ALL">All statuses</option><option value="PUBLISHED">Published</option><option value="DRAFT">Drafts</option></select><select aria-label="Sort portfolios" value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">Recently updated</option><option value="name">Alphabetical</option></select><button className="icon-button" aria-label="Grid view" onClick={()=>setList(false)}><LayoutGrid size={17}/></button><button className="icon-button" aria-label="List view" onClick={()=>setList(true)}><List size={17}/></button></div>
    {loading
      ? <div className="dashboard-loading"><span className="loading-spinner" />Loading your portfolios…</div>
      : <PortfolioGrid portfolios={shown} onPublish={toggle} onDelete={remove} className={list?"portfolio-list":""} />}
  </div></main>;
}
