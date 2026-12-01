import { service } from "@/core/auth/identite";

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
