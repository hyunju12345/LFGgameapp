import React, { useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Asset } from "expo-asset";
import { SvgUri } from "react-native-svg";
import { colors } from "./ui";

const time = Asset.fromModule(require("../assets/landing/time.svg")).uri;
const status = Asset.fromModule(require("../assets/landing/status.svg")).uri;
const mascot = Asset.fromModule(require("../assets/landing/mascot.svg")).uri;
const arrow = Asset.fromModule(require("../assets/landing/arrow.svg")).uri;

/** Figma Page 3 / 577:1976. The phone is the original decorative image layer. */
export function Landing({ onStart }: { onStart: () => void }) {
  const [size, setSize] = useState({ width: 402, height: 874 });
  const scale = size.width / 402;
  return <View style={s.page}>
    <View style={s.canvas} onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
      <LinearGradient colors={["#000000", "#7b5fa2"]} locations={[.24519 / 1.0976, 1]} start={{ x: .335, y: 0 }} end={{ x: .665, y: 1 }} style={{ position: "absolute", top: 0, left: 0, right: 0, height: "109.76%" }} />
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden style={{ position: "absolute", left: 173 * scale, top: size.height * 244 / 874, width: 208 * scale, height: 209.199 * scale, alignItems: "center", justifyContent: "center" }}>
        <View style={{ transform: [{ rotate: "22.51deg" }, { scale }] }}><SvgUri uri={mascot} width={208} height={209.199} /></View>
      </View>
      {Platform.OS === "web" && <View pointerEvents="none" accessibilityElementsHidden aria-hidden style={s.statusBar}>
        <View style={{ position: "absolute", left: 45.55 * scale, top: 12.31 * scale }}><SvgUri uri={time} width={55.4109} height={21.5487} /></View>
        <View style={{ position: "absolute", right: 39.06 * scale, top: 17.78 * scale }}><SvgUri uri={status} width={68.4031} height={11.6322} /></View>
      </View>}
      <View style={[s.heading, { top: size.height * 138 / 874, gap: 12 * scale }]}>
        <Text accessibilityRole="header" style={[s.logo, { fontSize: 30 * scale, lineHeight: 43 * scale }]}>TOMORU</Text>
        <Text style={[s.tagline, { fontSize: 16 * scale, lineHeight: 19 * scale }]}>Find your party. Play together.</Text>
      </View>
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden style={{ position: "absolute", width: 317 * scale, height: 648 * scale, left: 43 * scale, top: size.height * 379.01 / 874 }}>
        <Image accessible={false} source={require("../assets/landing/phone.png")} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />
        <LinearGradient colors={["rgba(0,0,0,0)", "#191919"]} style={StyleSheet.absoluteFill} />
      </View>
      <View style={[s.startPosition, { top: Math.min(size.height * 760 / 874, size.height - 64) }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Get Started" onPress={onStart} style={({ pressed }) => [s.start, pressed && { opacity: .8 }]}>
          <Text style={s.startText}>Get Started</Text>
          <View style={{ transform: [{ rotate: "-90deg" }] }}><SvgUri uri={arrow} width={16} height={16} /></View>
        </Pressable>
      </View>
    </View>
  </View>;
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#000000", alignItems: "center" },
  canvas: { flex: 1, width: "100%", maxWidth: 402, overflow: "hidden", backgroundColor: "#000000" },
  statusBar: { position: "absolute", top: 0, left: 0, right: 0, height: 48 },
  heading: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  logo: { color: colors.brand, fontFamily: "RiaSans-ExtraBold", textAlign: "center" },
  tagline: { color: "rgba(255,255,255,.67)", fontFamily: "Pretendard-SemiBold", textAlign: "center" },
  startPosition: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  start: { minWidth: 140, minHeight: 35, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, backgroundColor: colors.brand, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  startText: { color: "white", fontFamily: "Pretendard-Regular", fontSize: 16, lineHeight: 19 },
});
