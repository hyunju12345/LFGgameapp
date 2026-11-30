import React from "react";
import { Redirect, useLocalSearchParams } from "expo-router";
export default function PreviewConversation() { const { id } = useLocalSearchParams<{id?: string}>(); const partyId = id === "party" ? "team-korea" : id?.startsWith("party:") ? id.slice(6) : undefined; return <Redirect href={partyId ? { pathname: "/connect-discord", params: { id: partyId } } : "/games"} />; }
