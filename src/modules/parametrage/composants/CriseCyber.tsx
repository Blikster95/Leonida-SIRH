import { Clock, DatabaseBackup, ExternalLink, KeyRound, LifeBuoy, ListChecks } from "lucide-react";
import { CRISE_CYBER, ROTATION_SECRETS } from "../donnees/fichesUtilisation";
import { CarteVerre } from "./CarteVerre";

const TITRE = "flex items-center gap-2 font-titre text-base font-semibold";

/** Fiche réflexe « Gestion de crise cyber » : texte seul, tiré de la base de connaissances (`CRISE_CYBER`). */
export function CriseCyber() {
  const { intro, etapes, contacts, delais, noteDelais, sauvegarde, conseilSauvegarde, verifieLe } = CRISE_CYBER;
  return (
    <div className="space-y-6">
      <p className="rounded-2xl border border-orange-400/60 bg-orange-400/15 px-4 py-3 text-sm">{intro}</p>

      <div data-tour="param-cyber-crise-urgence" className="grid scroll-mt-20 gap-4 lg:grid-cols-2">
        <CarteVerre as="section" aria-labelledby="crise-contacts" className="p-5">
          <h3 id="crise-contacts" className={TITRE}>
            <LifeBuoy size={18} aria-hidden="true" />
            Qui contacter
          </h3>
          <ul className="mt-2 divide-y divide-bord">
            {contacts.map((c) => (
              <li key={c.nom} className="py-3 last:pb-0">
                <p className="text-sm font-medium">{c.nom}</p>
                <p className="mt-0.5 text-sm text-texte-2">{c.role}</p>
                <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {c.liens.map((l) => {
                    const site = l.url.startsWith("https:");
                    return (
                      <a key={l.url} href={l.url} {...(site && { target: "_blank", rel: "noopener noreferrer" })} className="inline-flex items-center gap-1 text-accent underline">
                        {l.libelle}
                        {site && <ExternalLink size={12} aria-hidden="true" />}
                        {site && <span className="sr-only"> (nouvel onglet)</span>}
                      </a>
                    );
                  })}
                </p>
              </li>
            ))}
          </ul>
        </CarteVerre>

        <CarteVerre as="section" aria-labelledby="crise-delais" className="p-5">
          <h3 id="crise-delais" className={TITRE}>
            <Clock size={18} aria-hidden="true" />
            Délais à respecter
          </h3>
          <ul className="mt-2 divide-y divide-bord">
            {delais.map((d) => (
              <li key={d.cadre + d.delai} className="flex gap-4 py-3">
                <span className="w-16 shrink-0 font-titre text-xl font-semibold">{d.delai}</span>
                <div className="min-w-0 text-sm">
                  <p className="font-medium">{d.cadre}</p>
                  <p className="mt-0.5 text-texte-2">{d.obligation}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-bord pt-3 text-xs text-texte-2">{noteDelais}</p>
        </CarteVerre>
      </div>

      <section data-tour="param-cyber-crise-etapes" aria-labelledby="crise-etapes" className="scroll-mt-20">
        <h3 id="crise-etapes" className={`mb-3 ${TITRE}`}>
          <ListChecks size={18} aria-hidden="true" />
          Les 4 étapes
        </h3>
        <ol className="grid gap-4 md:grid-cols-2">
          {etapes.map((e, i) => (
            <li key={e.titre}>
              <CarteVerre className="h-full p-5">
                <h4 className="flex items-center gap-3 text-sm font-medium">
                  <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-xl bg-(image:--degrade) font-titre font-semibold text-white">
                    {i + 1}
                  </span>
                  {e.titre}
                </h4>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-texte-2">
                  {e.actions.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </CarteVerre>
            </li>
          ))}
        </ol>
      </section>

      <CarteVerre as="section" aria-labelledby="crise-sauvegarde" className="p-5">
        <h3 id="crise-sauvegarde" className={TITRE}>
          <DatabaseBackup size={18} aria-hidden="true" />
          Règle de sauvegarde 3-2-1
        </h3>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          {sauvegarde.map((s) => (
            <li key={s.nombre} className="flex items-center gap-3 rounded-xl border border-bord bg-surface-2/50 px-4 py-3 text-sm">
              <span className="font-titre text-2xl font-semibold">{s.nombre}</span>
              {s.texte}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-texte-2">{conseilSauvegarde}</p>
      </CarteVerre>

      <CarteVerre as="section" aria-labelledby="crise-secrets" className="p-5">
        <h3 id="crise-secrets" className={TITRE}>
          <KeyRound size={18} aria-hidden="true" />
          Rotation des secrets du serveur
        </h3>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-texte-2">
          {ROTATION_SECRETS.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </CarteVerre>

      <p className="text-xs text-texte-2">Contacts et délais vérifiés le {verifieLe}. D&apos;après les recommandations de l&apos;ANSSI, de la CNIL et de Cybermalveillance.gouv.fr.</p>
    </div>
  );
}
