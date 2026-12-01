import { service } from "@/lib/libelles";

type AvatarProps = { prenom: string; nom: string; code: string; grand?: boolean };

export function Avatar({ prenom, nom, code, grand = false }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full border-2 bg-surface-2 font-titre font-medium text-texte ${
        grand ? "size-16 text-xl" : "size-10 text-sm"
      }`}
      style={{ borderColor: service(code).couleur }}
    >
      {prenom.charAt(0)}
      {nom.charAt(0)}
    </span>
  );
}

export function BadgeService({ code }: { code: string }) {
  const s = service(code);
  return (
    <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap">
      <svg viewBox="0 0 12 14" className="h-3 w-auto" aria-hidden="true">
        <path d="M6 0l6 3.5v7L6 14 0 10.5v-7Z" fill={s.couleur} />
      </svg>
      {s.libelle}
    </span>
  );
}

export function BadgeContrat({ type }: { type: string }) {
  return (
    <span className="inline-block rounded-full border border-bord bg-surface-2 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
      {type}
    </span>
  );
}
