export async function portableMath() {
  return (await import("../wasm/publickey.generated.js")).createPublicKeyModule();
}
