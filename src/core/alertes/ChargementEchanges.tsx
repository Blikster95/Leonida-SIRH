import { Bell, Inbox, LifeBuoy, Send, Star, Trash2 } from "lucide-react";
import { ChargementModule } from "@/core/navigation/ChargementModule";

const RUBRIQUES = [
  { cle: "reception", libelle: "Boîte de réception", icone: Inbox },
  { cle: "notifications", libelle: "Notification", icone: Bell },
  { cle: "envoyes", libelle: "Envoyés", icone: Send },
  { cle: "corbeille", libelle: "Corbeille", icone: Trash2 },
  { cle: "favoris", libelle: "Favoris", icone: Star },
  { cle: "tickets", libelle: "Mes tickets", icone: LifeBuoy },
].map(({ cle, libelle, icone: Icone }) => ({ cle, libelle, icone: <Icone size={16} aria-hidden="true" /> }));

/** Squelette de « Mes échanges » (`loading.tsx`) : titre et rubriques réels (mêmes libellés qu'`EnteteEchanges`). */
export default function ChargementEchanges() {
  return <ChargementModule titre="Mes échanges" sousTitre={null} onglets={RUBRIQUES} parametre="vue" />;
}
