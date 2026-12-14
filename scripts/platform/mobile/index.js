import React from "react";
import { Platform, Text } from "react-native";
import { registerRootComponent } from "expo";
import { getRandomValues } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { Probe } from "./shared";

const entropy = globalThis.crypto?.getRandomValues ? "host crypto.getRandomValues" : "expo-crypto";
if (entropy === "expo-crypto") {
  if (!globalThis.crypto) globalThis.crypto = {};
  globalThis.crypto.getRandomValues = getRandomValues;
}

function report(result) {
  const evidence = { ...result, platform: Platform.OS, os: Platform.Version,
    reactNative: Platform.constants.reactNativeVersion, hermes: !!globalThis.HermesInternal, entropy };
  if (!evidence.hermes || __DEV__) Object.assign(evidence, { ok: false, error: "Expected release Hermes" });
  const pending = new File(Paths.document, "platform-result.tmp");
  pending.create({ overwrite: true });
  pending.write(JSON.stringify(evidence));
  pending.move(new File(Paths.document, "platform-result.json"));
}

function App() {
  return React.createElement(React.Fragment, null, React.createElement(Text, null, "react-hash validation"),
    React.createElement(Probe, { report }));
}
registerRootComponent(App);
