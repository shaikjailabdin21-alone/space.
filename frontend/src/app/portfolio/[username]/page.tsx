export default function PublicPortfolioPage({ username = "" }: { username?: string }) {
  return <main className="shell"><h1>Portfolio: {username}</h1><p className="muted">Published portfolio lookup will be implemented with the publishing system.</p></main>;
}
