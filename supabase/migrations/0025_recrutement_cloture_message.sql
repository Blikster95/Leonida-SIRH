-- Recrutement, Lot 1 Cooptation : évolutions après recette (08/12/2026).
--   - Le statut « Recrutement clôturé » disparaît de la saisie RH : une cooptation Retenue ou Non retenue
--     est clôturée. Côté salarié, toute cooptation archivée s'affiche « Recrutement clôturé ».
--   - Le RH adresse au salarié à l'origine un message avec la décision finale (conservé ici et envoyé
--     dans « Mes échanges »).
-- Rejouable : `npm run db:migrate` rejoue tous les fichiers.

-- Reprise des éventuelles cooptations encore en « Recrutement clôturé » (clôture sans décision).
alter table public.recrutement_cooptations drop constraint if exists recrutement_cooptations_statut_check;

update public.recrutement_cooptations
   set statut = 'NON_RETENUE',
       motif_refus = coalesce(motif_refus, 'Recrutement clôturé sans décision (reprise automatique)')
 where statut = 'CLOTUREE';

alter table public.recrutement_cooptations add constraint recrutement_cooptations_statut_check
  check (statut in ('RECUE', 'ETUDIEE', 'RETENUE', 'NON_RETENUE'));

-- Message de décision finale adressé au salarié à l'origine.
alter table public.recrutement_cooptations add column if not exists message_coopteur text;
alter table public.recrutement_cooptations add column if not exists message_envoye_le timestamptz;
alter table public.recrutement_cooptations add column if not exists message_envoye_par integer
  references public.collaborateurs (id_collaborateur);
alter table public.recrutement_cooptations drop constraint if exists recrutement_cooptations_message_ck;
alter table public.recrutement_cooptations add constraint recrutement_cooptations_message_ck
  check (message_coopteur is null or char_length(message_coopteur) <= 2000);

-- Définitions : plus de « Recrutement clôturé » dans la liste des statuts.
update public.recrutement_parametres
   set valeur = valeur - 'CLOTUREE', updated_at = now()
 where cle = 'statuts' and valeur ? 'CLOTUREE';
