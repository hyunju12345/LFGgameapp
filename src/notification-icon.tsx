import React from "react";
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import type { AppNotification } from "./data";
export function NotificationIcon({ kind }: { kind: AppNotification["kind"] }) {
  const accepted = kind.endsWith("accepted");
  const color = accepted ? "#36d99b" : kind === "party" ? "#78aeff" : "#bd8aff";
  return <View style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}>
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {kind === "party" || kind === "invite-accepted" ? <><Path d="M3 9h18v11H3zM3 9l3-5h12l3 5M12 9v11" />{accepted && <Path d="m7 15 3 3 6-6" />}</> : <><Circle cx={9} cy={7} r={3} /><Path d="M3 21v-3a6 6 0 0 1 10-4" />{accepted ? <Path d="m15 18 2 2 4-5" /> : kind === "join-request" ? <><Circle cx={18} cy={17} r={4} /><Path d="M18 15v2l1 1" /></> : <Path d="M18 13v8M14 17h8" />}</>}
    </Svg>
  </View>;
}
