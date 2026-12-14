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

function evidenceFor(result) {
  const evidence = { ...result, platform: Platform.OS, os: Platform.Version,
    reactNative: Platform.constants.reactNativeVersion, hermes: !!globalThis.HermesInternal, entropy };
  if (!evidence.hermes || __DEV__) Object.assign(evidence, { ok: false, error: "Expected release Hermes" });
  return JSON.stringify(evidence);
}

function App() {
  const [status, setStatus] = React.useState("Running crypto checks");
  const report = React.useCallback(result => {
    const json = evidenceFor(result);
    if (Platform.OS === "ios") {
      const pending = new File(Paths.document, "platform-result.tmp");
      pending.create({ overwrite: true });
      pending.write(json);
      pending.move(new File(Paths.document, "platform-result.json"));
    }
    setStatus("react-hash-result " + json);
  }, []);
  return React.createElement(React.Fragment, null,
    React.createElement(Text, { accessible: true, accessibilityLabel: status }, status),
    React.createElement(Probe, { report }));
}
registerRootComponent(App);
