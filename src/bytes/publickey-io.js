import { byteView } from "./codecs.js";

export function fixed(input, n) {
  const view = byteView(input);
  if (view.length !== n) throw new RangeError("Expected " + n + " bytes");
  return view;
}

export function createRunner(create) {
  // Operations below enter native code synchronously after initialization.
  // A cached instance is released only after outputs are copied and scratch is cleared.
  let available;
  return async function run(operation, inputs, lengths, args = []) {
    const size = inputs.reduce((sum, view) => sum + view.length, lengths.reduce((a, b) => a + b, 0));
    if (size > 0x7ff00000) throw new RangeError("Input exceeds module capacity");
    const owned = inputs.map((view) => view.slice());
    let module;
    try {
      module = available;
      if (module) available = undefined;
      else module = await create();
      if (!module.pq_reserve(size)) throw new RangeError("Insufficient memory");
      const io = new Uint8Array(module.memory.buffer, module.pq_io(), size);
      let offset = 0;
      for (const data of owned) {
        io.set(data, offset);
        offset += data.length;
      }
      if (module[operation](...args) === 0) throw new Error("Invalid key encoding");
      return lengths.map((length) => {
        const out = io.slice(offset, offset + length);
        offset += length;
        return out;
      });
    } finally {
      for (const input of owned) input.fill(0);
      if (module) {
        const memory = new Uint8Array(module.memory.buffer);
        memory.fill(0, module.pq_stack_low(), module.pq_stack_high());
        memory.fill(0, module.pq_io());
        if (memory.length <= 1048576 && !available) available = module;
      }
    }
  };
}
