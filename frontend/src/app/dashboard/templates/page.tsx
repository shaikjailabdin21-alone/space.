import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Eye, Search, Sparkles } from "lucide-react";
import { templateRegistry } from "@/features/portfolio/portfolio-renderer";

const templates = [
  ["developer", "Developer Portfolio", "A crisp project-first home for engineers.", "Developer", "#071426", "#35b9ff"],
  ["minimal", "Minimal Portfolio", "Quiet typography that keeps the work in focus.", "Minimal", "#f2f0eb", "#21201e"],
  ["creative", "Creative Designer", "Editorial layouts and expressive color.", "Designer", "#23162b", "#ff72bd"],
  ["corporate", "Professional Corporate", "Structured, confident and easy to scan.", "Corporate", "#102238", "#62d6be"],
  ["midnight", "Dark Neon Portfolio", "A dark canvas with electric highlights.", "Dark", "#090d18", "#44a5ff"],
  ["luxury", "Luxury Black & Gold", "A refined presentation with warm metallic accents.", "Creative", "#171410", "#d6b568"],
  ["cyberpunk", "Cyberpunk Portfolio", "High-energy contrast for unconventional work.", "Dark", "#1a1027", "#ef4fff"],
  ["glass", "Glassmorphism Portfolio", "Layered translucent panels and soft light.", "Creative", "#10252e", "#5ae0cf"],
  ["student", "Student Portfolio", "A welcoming showcase for emerging talent.", "Student", "#f2f7ff", "#4a77ed"],
  ["freelancer", "Freelancer Portfolio", "Lead with services, proof and a clear contact path.", "Freelancer", "#13251f", "#75d6a7"],
  ["ai-engineer", "AI Engineer Portfolio", "Technical storytelling with a future-facing feel.", "Developer", "#101426", "#9a83ff"],
  ["data-scientist", "Data Scientist Portfolio", "A clean system for insight-led case studies.", "Developer", "#102532", "#43d4df"],
];
const filters = ["All", "Developer", "Designer", "Student", "Freelancer", "Corporate", "Dark", "Minimal", "Creative"];
export default function DashboardTemplatesPage() {
  const [filter, setFilter] = useState("All"); const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<(typeof templates)[number] | null>(null);
  const visible = useMemo(() => templates.filter(([id,name,description,category]) => (filter === "All" || category === filter) && `${id} ${name} ${description}`.toLowerCase().includes(query.toLowerCase())), [filter, query]);
  return <main className="dashboard-content"><div className="dashboard-welcome"><div><span className="eyebrow"><Sparkles size={14}/> TEMPLATE LIBRARY</span><h1>Find your starting point</h1><p>Choose a visual direction. You can customize the content and design in the builder.</p></div><label className="portfolio-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search templates"/></label></div><div className="collection-filter">{filters.map(item=><button key={item} onClick={()=>setFilter(item)} className={filter===item?"filter-active":""}>{item}</button>)}</div><div className="template-library">{visible.map(template=>{const [id,name,description,category]=template;const theme=templateRegistry[id as keyof typeof templateRegistry];const artStyle={background:theme.bg,color:theme.fg,"--template-accent":theme.accent} as React.CSSProperties;return <article className="template-card" key={id}><div className="template-art" style={artStyle}><span className="template-art-kicker">{category} / 2025</span><strong>{name}</strong><i/><i/><i/></div><div className="template-card-copy"><span className="eyebrow">{category.toUpperCase()}</span><h2>{name}</h2><p>{description}</p><button className="primary-button" onClick={()=>setPreview(template)}><Eye size={15}/> Preview</button></div></article>})}</div>{!visible.length&&<p className="muted">No templates match that search.</p>}{preview&&<div role="dialog" aria-modal="true" className="template-modal"><button aria-label="Close preview" onClick={()=>setPreview(null)}>×</button><div className="template-art" style={{background:templateRegistry[preview[0] as keyof typeof templateRegistry].bg,color:templateRegistry[preview[0] as keyof typeof templateRegistry].fg,"--template-accent":templateRegistry[preview[0] as keyof typeof templateRegistry].accent} as React.CSSProperties}><span className="template-art-kicker">{preview[3]}</span><strong>{preview[1]}</strong><i/><i/><i/></div><h2>{preview[1]}</h2><p>{preview[2]}</p><Link className="primary-button" to={`/dashboard/create?template=${preview[0]}`}>Use this template <ArrowUpRight size={15}/></Link></div>}</main>;
}
