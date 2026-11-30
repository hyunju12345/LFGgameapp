import React from "react";
import { Redirect, useLocalSearchParams } from "expo-router";
export default function Chat() { const { id } = useLocalSearchParams<{id?: string}>(); return <Redirect href={id ? { pathname: "/connect-discord", params: { id } } : "/games"} />; }
