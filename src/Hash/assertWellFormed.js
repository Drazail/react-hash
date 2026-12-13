const isWellFormed = String.prototype.isWellFormed;
// In Unicode mode a valid surrogate pair is one code point outside this range.
const loneSurrogate = /[\ud800-\udfff]/u;

export function assertWellFormed(message) {
  const valid = typeof isWellFormed === "function"
    ? isWellFormed.call(message)
    : !loneSurrogate.test(message);
  if (!valid) encodeURIComponent(message);
}
