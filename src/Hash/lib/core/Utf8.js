/* eslint linebreak-style: ["error", "windows"] */
/* eslint-disable no-use-before-define */

import Latin1 from './Latin1.js';
import WordArray from './WordArray.js';
import { assertWellFormed } from "../../assertWellFormed.js";

/**
 * UTF-8 encoding strategy.
 */

const encoder = typeof TextEncoder === "function" ? new TextEncoder() : undefined;
export function encodeLongString(text) {
  if (encoder && typeof text === "string" && text.length >= 256) {
    assertWellFormed(text);
    return encoder.encode(text);
  }
}

const Utf8 = {
  /**
     * Converts a word array to a UTF-8 string.
     *
     * @param {WordArray} wordArray The word array.
     *
     * @return {string} The UTF-8 string.
     *
     * @static
     *
     * @example
     *
     *     var utf8String = CryptoJS.enc.Utf8.stringify(wordArray);
     */
  stringify(wordArray) {
    try {
      return decodeURIComponent(escape(Latin1.stringify(wordArray)));
    } catch (e) {
      throw new Error('Malformed UTF-8 data');
    }
  },

  /**
     * Converts a UTF-8 string to a word array.
     *
     * @param {string} utf8Str The UTF-8 string.
     *
     * @return {WordArray} The word array.
     *
     * @static
     *
     * @example
     *
     *     var wordArray = CryptoJS.enc.Utf8.parse(utf8String);
     */
  parse(utf8Str) {
    if (typeof utf8Str === 'string') {
      const bytes = encodeLongString(utf8Str);
      if (bytes) return new WordArray(bytes);
      const words = [];
      for (let i = 0; i < utf8Str.length; i += 4) {
        const a = utf8Str.charCodeAt(i) | 0;
        const b = utf8Str.charCodeAt(i + 1) | 0;
        const c = utf8Str.charCodeAt(i + 2) | 0;
        const d = utf8Str.charCodeAt(i + 3) | 0;
        if ((a | b | c | d) > 0x7f) {
          return Latin1.parse(unescape(encodeURIComponent(utf8Str)));
        }
        words.push((a << 24) | (b << 16) | (c << 8) | d);
      }
      return new WordArray(words, utf8Str.length);
    }

    return Latin1.parse(unescape(encodeURIComponent(utf8Str)));
  },
};

export default Utf8;
