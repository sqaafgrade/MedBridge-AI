/** Centered three-ball bounce indicator used across Next.js route loading boundaries. */
export function PageLoader({ label = 'Loading MedBridge AI' }: { label?: string }) {
  return (
    <main className="loading-page" role="status" aria-live="polite" aria-label={label}>
      <div className="bouncing-balls" aria-hidden="true">
        <span className="bouncing-ball" />
        <span className="bouncing-ball" />
        <span className="bouncing-ball" />
      </div>
      <p className="loading-label">{label}…</p>
    </main>
  );
}
