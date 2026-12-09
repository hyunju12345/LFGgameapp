import React from "react";
import { router } from "expo-router";
import { Party } from "./data";
import { useStore } from "./store";
import { deletePreviewParty } from "./party-preview";
import { PartyOptions } from "./party-options";
export function TeamPartyOptions({ party, onDeleted, fromHome = false }: { party: Party; onDeleted?: () => void; fromHome?: boolean }) {
  const { data, demo, request, refresh } = useStore();
  if (party.owner !== data.user.id) return null;
  return <PartyOptions icon="more" label={`More options for ${party.name}`} title="Delete party?" detail="This removes the party from Tomoru. Its Discord server and channel will stay." onEdit={() => router.push({ pathname: "/party/[id]", params: { id: party.id, ...(fromHome ? { fromHome: "1" } : {}) } })} onDelete={async () => {
    if (demo) await deletePreviewParty(party.id, data.user.id);
    else { await request(`/parties/${party.id}`, "DELETE"); await refresh(); }
    onDeleted?.();
  }} />;
}
