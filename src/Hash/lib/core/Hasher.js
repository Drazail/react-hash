/* eslint linebreak-style: ["error", "windows"] */
/* eslint-disable no-use-before-define */

import Base from './Base.js';
import BufferedBlockAlgorithm from './BufferedBlockAlgorithm.js';
import HMAC from './HMAC.js';
import WordArray from './WordArray.js';
import { encodeLongString } from "./Utf8.js";

/**
 * Abstract hasher template.
 *
 * @property {number} blockSize
 *
 *     The number of 32-bit words this hasher operates on. Default: 16 (512 bits)
 */
export default class Hasher extends BufferedBlockAlgorithm {
  constructor(cfg) {
    super();

    this.blockSize = 512 / 32;

    /**
       * Configuration options.
       */
    this.cfg = Object.assign(new Base(), cfg);

    // Set initial values
    this.reset();
  }

  /**
     * Creates a shortcut function to a hasher's object interface.
     *
     * @param {Hasher} SubHasher The hasher to create a helper for.
     *
     * @return {Function} The shortcut function.
     *
     * @static
     *
     * @example
     *
     *     var SHA256 = CryptoJS.lib.Hasher._createHelper(CryptoJS.algo.SHA256);
     */
  static _createHelper(SubHasher) {
    return (message, cfg) => new SubHasher(cfg).finalize(message);
  }

  /**
     * Creates a shortcut function to the HMAC's object interface.
     *
     * @param {Hasher} SubHasher The hasher to use in this HMAC helper.
     *
     * @return {Function} The shortcut function.
     *
     * @static
     *
     * @example
     *
     *     var HmacSHA256 = CryptoJS.lib.Hasher._createHmacHelper(CryptoJS.algo.SHA256);
     */
  static _createHmacHelper(SubHasher) {
    return (message, key) => new HMAC(SubHasher, key).finalize(message);
  }

  /**
     * Resets this hasher to its initial state.
     *
     * @example
     *
     *     hasher.reset();
     */
  reset() {
    // Reset data buffer
    super.reset.call(this);

    // Perform concrete-hasher logic
    this._doReset();
  }

  /**
     * Updates this hasher with a message.
     *
     * @param {WordArray|string} messageUpdate The message to append.
     *
     * @return {Hasher} This hasher.
     *
     * @example
     *
     *     hasher.update('message');
     *     hasher.update(wordArray);
     */
  update(messageUpdate) {
    // Append
    this._append(messageUpdate);

    // Update the hash
    this._process(false, false);

    // Chainable
    return this;
  }

  _compressByteSchedules(bytes, full) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, full);
    const words = this.blockSize;
    const block = this._getSchedule();
    for (let offset = 0; offset < full; offset += words * 4) {
      for (let i = 0; i < words; i++) block[i] = view.getInt32(offset + i * 4);
      this._compressSchedule(block);
    }
  }

  /**
     * Finalizes the hash computation.
     * Note that the finalize operation is effectively a destructive, read-once operation.
     *
     * @param {WordArray|string} messageUpdate (Optional) A final message update.
     *
     * @return {WordArray} The hash.
     *
     * @example
     *
     *     var hash = hasher.finalize();
     *     var hash = hasher.finalize('message');
     *     var hash = hasher.finalize(wordArray);
     */
  finalize(messageUpdate) {
    // Compress complete blocks directly. The padding code only needs the tail.
    if ((this._getSchedule || this._doProcessByteBlocks) && !this._data.sigBytes && !this._minBufferSize) {
      const bytes = messageUpdate instanceof Uint8Array ? messageUpdate : encodeLongString(messageUpdate);
      if (bytes) {
        const words = this.blockSize;
        const size = words * 4;
        const full = bytes.length - bytes.length % size;
        this._nDataBytes += bytes.length;
        if (full) {
          if (this._doProcessByteBlocks) this._doProcessByteBlocks(bytes, full);
          else this._compressByteSchedules(bytes, full);
        }
        if (full < bytes.length) this._data = new WordArray(full ? bytes.subarray(full) : bytes);
        return this._doFinalize();
      }
    }
    if (messageUpdate instanceof Uint8Array) messageUpdate = new WordArray(messageUpdate);
    // Final message update
    if (messageUpdate) {
      this._append(messageUpdate);
    }

    // Perform concrete-hasher logic
    const hash = this._doFinalize();

    return hash;
  }
}
