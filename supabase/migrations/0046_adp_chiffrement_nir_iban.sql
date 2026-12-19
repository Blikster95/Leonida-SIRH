-- Cybersécurité, étape 3 : NIR et IBAN chiffrés par le serveur (AES-256-GCM, src/core/securite/chiffrement.ts).
-- Les contrôles de la migration 0021 n'acceptaient que le format en clair : ils acceptent aussi le format chiffré.
-- Le format en clair reste admis pour les valeurs antérieures. Aucune donnée n'est modifiée. Rejouable.

alter table public.adp_dossiers_personnels drop constraint if exists adp_dossiers_personnels_numero_secu_check;
alter table public.adp_dossiers_personnels add constraint adp_dossiers_personnels_numero_secu_check check (
  numero_secu ~ '^([0-9]{15}|enc:v1:[A-Za-z0-9_-]{16}:[A-Za-z0-9_-]{22}:[A-Za-z0-9_-]+)$'
);

alter table public.adp_dossiers_personnels drop constraint if exists adp_dossiers_personnels_iban_check;
alter table public.adp_dossiers_personnels add constraint adp_dossiers_personnels_iban_check check (
  iban ~ '^([A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}|enc:v1:[A-Za-z0-9_-]{16}:[A-Za-z0-9_-]{22}:[A-Za-z0-9_-]+)$'
);
