import { Link } from "react-router-dom";
export default function NotFound() {
  return <main className="shell"><h1>Page not found</h1><p className="muted">The page may have moved or may not be available.</p><Link to="/">Return home</Link></main>;
}
