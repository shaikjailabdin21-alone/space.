import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function AuthPage({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main className="auth-page">
      <Link className="auth-brand" to="/">FULNESSLABS <span>PORTFOLIO AI</span></Link>
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-glow" aria-hidden="true" />
        <h1 id="auth-title">{title}</h1>
        <p className="auth-description">{description}</p>
        {children}
      </section>
      <p className="auth-footnote">Secure portfolio tools from FULNESSLABS</p>
    </main>
  );
}
