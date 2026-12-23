"use server";

import { revalidatePath } from "next/cache";
import { journaliserAction } from "@/core/auth/session";
import { enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { exigerRhAdmin } from "./droits";
import { enErreur, MENTION_DSN, nomFichierDsn, TYPES_DECLARATION, type TypeDeclaration } from "./dsn";
import { empreinteDe, preparerDsn, type SuiviDsn } from "./lectureDsn";
import { cleMois, type EtatAction, type PeriodePaie } from "./types";

const refus = (erreur: string): EtatAction => ({ ok: false, erreur });

/**
 * Génère la DSN d'essai d'une période validée et enregistre l'export, réussi ou non. Les contrôles sont refaits ici : une
 * erreur donne un export au statut ERREUR, sans fichier. La période est verrouillée : deux exports ont deux numéros d'ordre.
 * La trace d'audit est écrite dans la même transaction : sans elle, aucun export.
 */
export async function genererDsn(idPeriode: number, type: TypeDeclaration): Promise<EtatAction> {
  const u = await exigerRhAdmin();
  const id = idPositif(idPeriode);
  if (!id || !TYPES_DECLARATION.includes(type)) return refus("Demande invalide : rechargez la page.");
  let r: EtatAction;
  try {
    r = await enTransaction(async (client): Promise<EtatAction> => {
      const { rows } = await client.query<PeriodePaie>("select id, annee, mois, statut from public.paie_periodes where id = $1 for update", [id]);
      const periode = rows[0];
      if (!periode) return refus("Période introuvable : rechargez la page.");
      if (periode.statut !== "VALIDEE") return refus("La DSN se génère à partir d'une période validée.");
      const { entete, individus, fichier, controles } = (await preparerDsn(periode, [type], client)).declarations[0];
      const bloque = enErreur(controles);
      const statut = bloque ? "ERREUR" : "GENERE";
      const nom = nomFichierDsn(periode, entete);
      const suivi: SuiviDsn = { version: 1, mention: MENTION_DSN, controles, entete, empreinte: empreinteDe(fichier.contenu) };
      const cree = await client.query<{ id: number }>(
        `insert into public.paie_dsn_exports (id_periode, type_declaration, mode_envoi, nom_fichier, nb_individus, nb_rubriques,
                                              total_brut, total_cotisations, controles_json, statut, id_auteur)
         values ($1, $2, 'ESSAI', $3, $4, $5, $6, $7, $8::jsonb, $9, $10)
         returning id`,
        [
          periode.id, type, nom, individus.length, fichier.nbRubriques, fichier.totalBrut, fichier.totalCotisations,
          JSON.stringify(suivi), statut, u.id,
        ],
      );
      await journaliserAction(
        {
          action: "PAYROLL_DSN_EXPORTED",
          ressource: { type: "paie_dsn_exports", id: cree.rows[0].id },
          metadata: { operation: "GENERATION", periode: cleMois(periode), type, mode: "ESSAI", statut, individus: individus.length },
        },
        client,
      );
      if (bloque) return refus("DSN non générée : corrigez les contrôles en erreur. La tentative figure dans l'historique.");
      return { ok: true, message: `${nom} généré en mode ESSAI : téléchargez-le depuis l'historique.`, jeton: Date.now() };
    });
  } catch (e) {
    console.error("DSN d'essai non générée :", e instanceof Error ? e.message : "erreur inconnue");
    return refus("Génération impossible, rien n'a été enregistré. Réessayez.");
  }
  revalidatePath("/paie");
  return r;
}
