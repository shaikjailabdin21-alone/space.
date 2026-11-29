"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="shell" role="alert">
      <h1>Something went wrong</h1>
      <p className="muted">This page could not be loaded. Try again.</p>
      <button type="button" onClick={reset}>Try again</button>
    </main>
  );
}
