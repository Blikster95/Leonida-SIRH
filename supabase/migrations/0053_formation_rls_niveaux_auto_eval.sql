-- Module Formation – RLS des deux tables créées par la migration 0051 (niveaux attendus, auto-évaluations). Migration idempotente.
-- Même modèle que les autres tables du module (0037, 0049) : RLS active sans aucune règle et droits retirés à anon et
-- authenticated. Les données ne sont accessibles que par le serveur de l'application.

do $$
declare t text;
begin
  foreach t in array array['formation_niveaux_attendus', 'formation_auto_evaluations']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
