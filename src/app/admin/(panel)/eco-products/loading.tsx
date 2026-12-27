export default function Loading() {
  return (
    <div role="status" className="animate-pulse">
      <span className="sr-only">Loading…</span>
      <div className="mb-8 h-8 w-48 bg-neutral-200" />
      <div className="mb-6 h-20 bg-neutral-200" />
      <div className="h-96 bg-neutral-200" />
    </div>
  );
}
