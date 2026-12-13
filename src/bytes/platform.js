export function entropyProvider() {
  return typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
}

export function equalTags(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}
