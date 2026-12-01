"use client";

export default function Erreur() {
  return (
    <div role="alert" className="rounded-2xl border border-bord bg-surface px-6 py-16 text-center">
      <h1 className="font-titre text-xl font-semibold">Les données n’ont pas pu être chargées</h1>
      <p className="mt-2 text-sm text-texte-2">La base de données ne répond pas. Réessayez dans un instant.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-6 h-11 rounded-xl px-5 text-sm font-medium text-white"
        style={{ background: "linear-gradient(90deg, #3b5ccd, #6647c1)" }}
      >
        Réessayer
      </button>
    </div>
  );
}
