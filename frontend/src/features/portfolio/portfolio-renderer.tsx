import type { CSSProperties } from "react";
import "./portfolio-renderer.css";

export const templateRegistry = {
  developer: { bg: "#071426", fg: "#e9f4ff", accent: "#35b9ff", font: "Inter, sans-serif", layout: "grid" },
  minimal: { bg: "#f2f0eb", fg: "#21201e", accent: "#6b5b4b", font: "Georgia, serif", layout: "minimal" },
  creative: { bg: "#23162b", fg: "#fff0fb", accent: "#ff72bd", font: "Georgia, serif", layout: "editorial" },
  corporate: { bg: "#102238", fg: "#e7f7ff", accent: "#62d6be", font: "Inter, sans-serif", layout: "grid" },
  midnight: { bg: "#090d18", fg: "#eef4ff", accent: "#44a5ff", font: "Inter, sans-serif", layout: "centered" },
  luxury: { bg: "#171410", fg: "#f8edcf", accent: "#d6b568", font: "Georgia, serif", layout: "editorial" },
  cyberpunk: { bg: "#1a1027", fg: "#fff0ff", accent: "#ef4fff", font: "Inter, sans-serif", layout: "grid" },
  glass: { bg: "#10252e", fg: "#e7ffff", accent: "#5ae0cf", font: "Inter, sans-serif", layout: "glass" },
  student: { bg: "#f2f7ff", fg: "#17233d", accent: "#4a77ed", font: "Inter, sans-serif", layout: "centered" },
  freelancer: { bg: "#13251f", fg: "#eafff2", accent: "#75d6a7", font: "Inter, sans-serif", layout: "grid" },
  "ai-engineer": { bg: "#101426", fg: "#f1efff", accent: "#9a83ff", font: "Inter, sans-serif", layout: "grid" },
  "data-scientist": { bg: "#102532", fg: "#e9fdff", accent: "#43d4df", font: "Inter, sans-serif", layout: "grid" },
  aurora: { bg: "#0b1924", fg: "#e8fff9", accent: "#63e6be", font: "Inter, sans-serif", layout: "glass" },
  editorial: { bg: "#f4efe7", fg: "#2b211d", accent: "#b76345", font: "Georgia, serif", layout: "editorial" },
} as const;

type Portfolio = { title: string; description?: string; template?: string; templateId?: string; content?: Record<string, any>; design?: Record<string, any> };
type Props = { portfolio: Portfolio; device?: "desktop" | "tablet" | "mobile"; localImages?: Array<{slot:string;url:string}> };
const list = (value: unknown): any[] => Array.isArray(value) ? value.filter(Boolean) : [];
const text = (value: unknown): string => typeof value === "string" ? value.trim() : "";
const present = (row: Record<string, any>) => Object.values(row).some((value) => typeof value === "string" && value.trim());
export function cloudinaryImageUrl(url:string,width:number):string{try{const parsed=new URL(url);if(parsed.hostname!=="res.cloudinary.com")return url;const marker="/image/upload/";const index=parsed.pathname.indexOf(marker);if(index<0)return url;return `${parsed.origin}${parsed.pathname.slice(0,index+marker.length)}f_auto,q_auto:good,w_${width},c_limit/${parsed.pathname.slice(index+marker.length)}${parsed.search}`}catch{return url}}

export function PortfolioRenderer({ portfolio, device = "desktop", localImages = [] }: Props) {
  const content = portfolio.content ?? {};
  const personal = content.personal ?? {};
  const about = content.about ?? {};
  const social = content.social ?? {};
  const skills = ["technical", "languages", "frameworks", "tools", "soft"].flatMap((key) => list(content.skills?.[key]));
  const projects = list(content.projects).filter(present);
  const experience = list(content.experience).filter(present);
  const education = list(content.education).filter(present);
  const achievements = content.achievements ?? {};
  const certifications = list(achievements.certifications).filter(present);
  const templateId = portfolio.templateId || portfolio.template || "midnight";
  const theme = templateRegistry[templateId as keyof typeof templateRegistry] ?? templateRegistry.midnight;
  const visible = portfolio.design?.visible ?? {};
  const style = {
    "--pr-bg": portfolio.design?.background || theme.bg,
    "--pr-fg": portfolio.design?.text || theme.fg,
    "--pr-accent": portfolio.design?.color || theme.accent,
    "--pr-font": portfolio.design?.font || theme.font,
  } as CSSProperties;
  const hasAbout = text(about.summary || about.description || about.objective || personal.bio);
  const visibleExperience = visible.experience !== false ? experience : [];
  const visibleEducation = visible.education !== false ? education : [];
  const visibleCertifications = visible.certifications !== false ? certifications : [];
  const hasBackground = visibleExperience.length + visibleEducation.length + visibleCertifications.length > 0;
  const contactEmail = text(social.email || personal.email);
  const socials = ["linkedin", "github", "instagram", "website"].filter((key) => text(social[key]));
  const localImage = (slot:string, fallback:string) => localImages.find((image)=>image.slot===slot)?.url || fallback;
  const profilePhoto = localImage("personal.photo",text(personal.photo));
  const safeImage = (event:React.SyntheticEvent<HTMLImageElement>) => { event.currentTarget.onerror=null; event.currentTarget.removeAttribute("srcset"); event.currentTarget.style.display="none"; };

  return <article className={`portfolio-renderer template-${templateId} layout-${theme.layout} device-${device}`} style={style}>
    <nav className="pr-nav"><a href="#top">{text(personal.name) || portfolio.title}</a><span>{hasAbout && <a href="#about">About</a>}{projects.length > 0 && visible.projects !== false && <a href="#projects">Work</a>}{hasBackground && <a href="#background">Background</a>}{contactEmail && <a href="#contact">Contact</a>}</span></nav>
    <header className="pr-hero" id="top">{profilePhoto && <img className="pr-avatar" src={cloudinaryImageUrl(profilePhoto,512)} onError={safeImage} srcSet={`${cloudinaryImageUrl(profilePhoto,256)} 256w, ${cloudinaryImageUrl(profilePhoto,512)} 512w`} sizes="(max-width: 600px) 96px, 112px" loading="eager" alt={`${text(personal.name) || "Profile"} profile`} />}<small>{templateId.replaceAll("-", " ").toUpperCase()} · PORTFOLIO</small>{text(personal.name) && <h1>{personal.name}</h1>}{text(personal.title) && <h2>{personal.title}</h2>}{(text(personal.bio) || text(portfolio.description)) && <p>{text(personal.bio) || text(portfolio.description)}</p>}{text(personal.location) && <p className="pr-location">{personal.location}</p>}{contactEmail && <a className="pr-contact-button" href={`mailto:${contactEmail}`}>Get in touch</a>}</header>
    {hasAbout && <section id="about"><small>ABOUT</small><h2>About</h2>{text(about.summary) && <p>{about.summary}</p>}{text(about.description) && <p>{about.description}</p>}{text(about.objective) && <p>{about.objective}</p>}{!text(about.summary || about.description || about.objective) && text(personal.bio) && <p>{personal.bio}</p>}</section>}
    {skills.length > 0 && visible.skills !== false && <section><small>EXPERTISE</small><h2>Skills</h2><div className="pr-skills">{skills.map((skill, i) => <span key={`${skill}-${i}`}>{skill}</span>)}</div></section>}
    {projects.length > 0 && visible.projects !== false && <section id="projects"><small>SELECTED WORK</small><h2>Projects</h2><div className="pr-projects">{projects.map((project, i) => <article key={i}>{(text(project["Thumbnail URL"]) || localImage(`3-${i}-Thumbnail URL`,"")) && <img loading="lazy" src={cloudinaryImageUrl(localImage(`3-${i}-Thumbnail URL`,project["Thumbnail URL"]),800)} onError={safeImage} srcSet={`${cloudinaryImageUrl(localImage(`3-${i}-Thumbnail URL`,project["Thumbnail URL"]),480)} 480w, ${cloudinaryImageUrl(localImage(`3-${i}-Thumbnail URL`,project["Thumbnail URL"]),960)} 960w`} sizes="(max-width: 600px) 100vw, 50vw" alt={text(project["Project name"]) || "Project"} />}<h3>{project["Project name"]}</h3>{text(project.Description) && <p>{project.Description}</p>}{text(project.Technologies) && <small>{project.Technologies}</small>}{text(project["Live demo URL"]) && <a href={project["Live demo URL"]} target="_blank" rel="noreferrer">View project</a>}</article>)}</div></section>}
    {hasBackground && <section id="background"><small>BACKGROUND</small><h2>Experience & education</h2>{visibleExperience.map((row, i) => <div className="pr-row" key={`x-${i}`}><h3>{text(row["Job title"]) || text(row.Company)}</h3>{text(row.Company) && text(row["Job title"]) && <p>{row.Company}</p>}{[row["Start date"], row["End date"]].some(Boolean) && <p>{[row["Start date"], row["End date"]].filter(Boolean).join(" — ")}</p>}{text(row.Responsibilities) && <p>{row.Responsibilities}</p>}</div>)}{visibleEducation.map((row, i) => <div className="pr-row" key={`e-${i}`}><h3>{text(row.Degree) || text(row.Institution)}</h3>{text(row.Institution) && text(row.Degree) && <p>{row.Institution}</p>}{[row["Start year"], row["End year"]].some(Boolean) && <p>{[row["Start year"], row["End year"]].filter(Boolean).join(" — ")}</p>}</div>)}{visibleCertifications.map((row, i) => <div className="pr-row" key={`c-${i}`}><h3>{row["Certificate name"]}</h3>{text(row["Issuing organization"]) && <p>{row["Issuing organization"]}</p>}{text(row["Certificate URL or image"])&&(/\.pdf(?:$|\?)/i.test(row["Certificate URL or image"])?<a href={row["Certificate URL or image"]} target="_blank" rel="noreferrer">View certificate</a>:<img className="pr-certificate-image" loading="lazy" src={cloudinaryImageUrl(localImage(`6-${i}-Certificate URL or image`,row["Certificate URL or image"]),640)} onError={safeImage} alt={text(row["Certificate name"])||"Certificate"}/>)}</div>)}</section>}
    {(text(achievements.awards) || text(achievements.achievements)) && <section><small>RECOGNITION</small><h2>Achievements</h2>{text(achievements.awards) && <p>{achievements.awards}</p>}{text(achievements.achievements) && <p>{achievements.achievements}</p>}</section>}
    {(contactEmail || text(personal.phone) || socials.length > 0) && social.showContact !== false && <section className="pr-contact" id="contact"><small>LET’S CONNECT</small><h2>Contact</h2>{contactEmail && <a href={`mailto:${contactEmail}`}>{contactEmail}</a>}{text(personal.phone) && <p>{personal.phone}</p>}<div>{socials.map((key) => <a key={key} href={social[key]} target="_blank" rel="noreferrer">{key}</a>)}</div></section>}
    <footer>© {new Date().getFullYear()} {text(personal.name) || portfolio.title}</footer>
  </article>;
}
