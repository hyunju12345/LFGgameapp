import React from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import CreateParty from "../create-party";
import { useStore } from "../../store";
import { usePreviewParties } from "../../party-preview";
import { Button, Empty, Screen } from "../../ui";

export default function PartyDetail() {
  const { id, fromHome } = useLocalSearchParams<{ id: string; fromHome?: string }>();
  const { data, demo } = useStore();
  const previews = usePreviewParties();
  const party = (demo ? previews : data.parties).find(p => p.id === id);
  if (!party) return <Screen title="Party"><Empty title="Party unavailable" detail="This party may have closed. Find another from the Party tab." /><Button title="View parties" onPress={() => router.replace("/games")} /></Screen>;
  if (party.owner === data.user.id) return <CreateParty key={party.id} existingParty={party} />;
  return <Redirect href={{ pathname: "/connect-discord", params: { id: party.id, ...(fromHome ? { fromHome: "1" } : {}) } }} />;
}
