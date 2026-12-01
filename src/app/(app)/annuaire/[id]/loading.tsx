export default function Chargement() {
  return (
    <div role="status" className="space-y-4 p-6">
      <span className="sr-only">Chargement du dossier…</span>
      <div className="size-16 animate-pulse rounded-full bg-surface-2" />
      <div className="h-32 animate-pulse rounded-2xl bg-surface" />
      <div className="h-48 animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}
