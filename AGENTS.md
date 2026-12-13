# Repository guidance

When local plans are present, start with [plans/AGENTS.md](plans/AGENTS.md). In a fresh checkout, use the README, package exports, declarations, source, and tests. Keep the core React-free and the public API function-oriented.

Ship only implementations owned by this package and APIs supplied by the host. React is the sole optional peer. Apply this rule to portable code, Node builds, generated bundles and WebAssembly. Independent test oracles and developer tooling belong outside the distributed runtime.
