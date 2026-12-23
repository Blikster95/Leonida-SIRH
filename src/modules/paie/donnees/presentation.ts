import type { Bulletin } from "./bulletins";
import { arrondir } from "./moteur";
import { formaterEuros, formaterNombre } from "./types";

/** Lignes d'un bulletin, communes à la fiche à l'écran et au PDF : les deux ne peuvent pas diverger. */
export type LigneBulletin = { libelle: string; calcul: string; montant: number };
export type SectionBulletin = { titre: string; lignes: LigneBulletin[]; total: { libelle: string; montant: number } };

const pct = (n: number) => `${formaterNombre(n)} %`;
const jours = (n: number) => `${formaterNombre(n)} j`;
const quatreDecimales = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export function sectionsBulletin({ montants: m, detail: d }: Pick<Bulletin, "montants" | "detail">): SectionBulletin[] {
  const p = d.parametres;
  const mutuelle = d.protection.mutuelle;
  const options = mutuelle && [mutuelle.option === "OPTION_1" ? "option 1" : mutuelle.option === "OPTION_2" ? "option 2" : "", mutuelle.famille ? "famille" : ""].filter(Boolean);
  const titres = `${d.titresRestaurant.nombre} titre${d.titresRestaurant.nombre > 1 ? "s" : ""} × ${formaterEuros(p.tr_valeur_faciale)}`;
  const transport: LigneBulletin = {
    libelle: "Indemnité de transport",
    calcul: d.presence.prorata < 1 && m.indemniteTransport > 0 ? "Au prorata de la présence" : "Forfait mensuel",
    montant: m.indemniteTransport,
  };
  // Lignes propres au mois : absentes du bulletin quand elles sont nulles.
  const siNonNulle = (l: LigneBulletin) => (l.montant === 0 ? [] : [l]);

  return [
    {
      titre: "Rémunération brute",
      lignes: [
        {
          libelle: "Salaire de base",
          calcul:
            d.presence.prorata < 1
              ? `${formaterEuros(d.contrat.salaireMensuel)} × ${jours(d.presence.joursSemainePresents)} ÷ ${formaterNombre(p.base_jours_absence)}`
              : "Mois entier",
          montant: m.salaireBase,
        },
        {
          libelle: "Prime d'ancienneté",
          calcul: `${d.anciennete.annees} an${d.anciennete.annees > 1 ? "s" : ""} : ${pct(d.anciennete.taux)} du salaire de base`,
          montant: m.primeAnciennete,
        },
        ...siNonNulle({
          libelle: "Heures supplémentaires",
          calcul: `${formaterNombre(d.heuresSup.nombre)} h × ${quatreDecimales.format(d.contrat.tauxHoraire)} € majoré de ${pct(d.heuresSup.majoration)}`,
          montant: m.montantHeuresSup,
        }),
        ...siNonNulle({ libelle: d.prime.libelle || "Prime ponctuelle", calcul: "Prime ponctuelle du mois", montant: m.primePonctuelle }),
        ...siNonNulle({
          libelle: "Absences non rémunérées",
          calcul: d.absences.plafonnee
            ? `${jours(d.absences.jours)}, retenue limitée au salaire de base`
            : `${jours(d.absences.jours)} × ${quatreDecimales.format(d.absences.tauxJournalier)} €`,
          montant: -m.retenueAbsences,
        }),
      ],
      total: { libelle: "Brut total", montant: m.brutTotal },
    },
    {
      titre: "Cotisations et retenues salariales",
      lignes: [
        { libelle: "Cotisations salariales forfaitaires", calcul: `${pct(p.taux_cotisations_salariales)} du brut`, montant: -m.cotisationsSalariales },
        {
          libelle: "Mutuelle, part salariale",
          calcul: options ? ["Standard", ...options].join(" + ") : "Sans adhésion",
          montant: -m.mutuelleSalariale,
        },
        {
          libelle: "Prévoyance, part salariale",
          calcul: d.protection.prevoyance === "AVANCE" ? "Avancée" : d.protection.prevoyance ? "Standard" : "Sans adhésion",
          montant: -m.prevoyanceSalariale,
        },
        { libelle: "Titres restaurant, part salariale", calcul: `${titres} à ${pct(100 - p.tr_part_employeur_pct)}`, montant: -m.trPartSalariale },
      ],
      total: {
        libelle: "Total des retenues",
        montant: -arrondir(m.cotisationsSalariales + m.mutuelleSalariale + m.prevoyanceSalariale + m.trPartSalariale),
      },
    },
    { titre: "Indemnités", lignes: [transport], total: { libelle: "Net à payer", montant: m.netAPayer } },
    {
      titre: "Part de l'employeur",
      lignes: [
        { libelle: "Brut total", calcul: "", montant: m.brutTotal },
        { libelle: "Cotisations patronales forfaitaires", calcul: `${pct(p.taux_cotisations_patronales)} du brut`, montant: m.cotisationsPatronales },
        { libelle: "Titres restaurant, part employeur", calcul: `${titres} à ${pct(p.tr_part_employeur_pct)}`, montant: m.trPartEmployeur },
        transport,
      ],
      total: { libelle: "Coût employeur", montant: m.coutEmployeur },
    },
  ];
}

/** Contrat en une ligne : « CDI · Temps plein 35h · 80 % ». */
export const resumeContrat = ({ contrat: c }: Bulletin["detail"]) => [c.type, c.cycle, c.etp < 1 ? `temps partiel ${pct(c.etp * 100)}` : ""].filter(Boolean).join(" · ");

export const formaterDate = (iso: string) => iso.split("-").reverse().join("/");
