/**
 * Memory Bridge Compression Utilities
 *
 * Provides LZ-string compression for message payload optimization
 */

// Simple LZ-string implementation for browser compatibility
const LZString = {
  compress: function (uncompressed: string): string {
    if (uncompressed == null) return '';
    let value = String(uncompressed);
    let dictionary: { [key: string]: number } = {};
    let dictionaryToCreate: { [key: string]: number } = {};
    let c: string;
    let wc: string;
    let w: string;
    let result: string[];
    let enlargeIn: number = 2; // Compensate for the first entry which should not count
    let dictSize: number = 3;
    let numBits: number = 2;
    let data: { [key: string]: any } = {};
    let next: number = 0;

    for (let i = 0; i < value.length; i += 1) {
      c = value.charAt(i);
      if (!dictionaryToCreate[c]) {
        dictionaryToCreate[c] = dictSize++;
        enlargeIn--;
      }
      if (enlargeIn == 0) {
        enlargeIn = Math.pow(2, numBits);
        numBits++;
      }
    }

    // Reset dictionary
    for (w in dictionaryToCreate) {
      dictionary[w] = dictionaryToCreate[w];
    }
    dictionaryToCreate = {};
    numBits = Math.log2(dictSize);
    enlargeIn = Math.pow(2, Math.floor(numBits));

    for (let i = 0; i < value.length; i += 1) {
      wc = value.charAt(i);
      w = wc;
      if (dictionary[w] != null) {
        wc = dictionary[w];
      } else if (dictionaryToCreate[w] != null) {
        wc = dictionaryToCreate[w];
      } else {
        wc = dictSize++;
        dictionaryToCreate[w] = wc;
        enlargeIn--;
        if (enlargeIn == 0) {
          enlargeIn = Math.pow(2, numBits);
          numBits++;
        }
      }
      data["string"] = data["string"] + wc.toString(2);
      enlargeIn--;
      if (enlargeIn == 0) {
        enlargeIn = Math.pow(2, numBits);
        numBits++;
      }
    }

    // Turn the data into a binary string
    for (w in dictionaryToCreate) {
      result.push(getChar(w));
      result.push(getChar(dictionaryToCreate[w].toString(2)));
    }

    return data["string"];
  },

  decompress: function (compressed: string): string {
    if (compressed == null) return '';
    if (compressed == '') return '';
    let dictionary: { [key: string]: any } = {};
    let next: number = 256;
    let enlargeIn: number = 4;
    let dictSize: number = 4;
    let numBits: number = 3;
    let entry: string = '';
    let result: string;
    let data: { [key: string]: any } = {};
    let i: number;
    let w: string;
    let bits: number;
    let resb: number;
    var maxpow = Math.pow(2, 2);
    bits = 0;

    for (i = 0; i < compressed.length; i++) {
      let code = compressed.charCodeAt(i);
      if (bits > 0) {
        entry += String.fromCharCode(code);
      } else {
        maxpow = Math.pow(2, numBits);
        if (code < maxpow) {
          entry = String.fromCharCode(code);
          if (bits == 0) {
            result = entry;
            bits = numBits;
            maxpow = Math.pow(2, bits);
          }
        } else {
          entry = '';
          for (var j = 0; j < numBits; j++) {
            resb = code & Math.pow(2, j);
            if (resb) {
              entry += "1";
            } else {
              entry += "0";
            }
          }
          entry = entry.reverse();
          code = parseInt(entry, 2);
          entry = String.fromCharCode(code);
          if (bits == 0) {
            result = entry;
            bits = numBits;
            maxpow = Math.pow(2, bits);
          }
        }
      }
      bits--;
      enlargeIn--;
      if (enlargeIn == 0) {
        enlargeIn = Math.pow(2, numBits);
        numBits++;
      }
      if (dictionary.length < 4) {
        dictionary.push("");
        dictionary.push("");
        dictionary.push("");
        dictionary.push("");
      }
      if (entry != '') {
        result += entry;
        if (dictionary.length < dictSize) {
          dictionary.push(entry);
        } else {
          if (dictSize == 4) {
            dictionary.push("");
            dictionary.push("");
            dictionary.push("");
            dictionary.push("");
          }
          dictionary[next] = entry;
          dictSize++;
          next++;
        }
        enlargeIn = Math.pow(2, numBits);
        numBits++;
      }
    }
    return result;
  }
};

// Helper function to get character from binary
function getChar(c: string): string {
  return String.fromCharCode(parseInt(c, 2));
}

/**
 * Compress message payload
 */
export function compressMessage(data: string): Uint8Array {
  if (!data) {
    return new Uint8Array(0);
  }

  try {
    // Compress using LZ-string
    const compressed = LZString.compress(data);

    // Convert to UTF-8 bytes
    const encoder = new TextEncoder();
    return encoder.encode(compressed);
  } catch (error) {
    console.warn('Compression failed, using original data:', error);

    // Fallback to original data
    const encoder = new TextEncoder();
    return encoder.encode(data);
  }
}

/**
 * Decompress message payload
 */
export function decompressMessage(compressedData: Uint8Array): string {
  if (!compressedData || compressedData.length === 0) {
    return '';
  }

  try {
    // Convert to string
    const decoder = new TextDecoder();
    const compressedString = decoder.decode(compressedData);

    // Decompress using LZ-string
    return LZString.decompress(compressedString);
  } catch (error) {
    console.warn('Decompression failed, using raw data:', error);

    // Fallback to raw data
    const decoder = new TextDecoder();
    return decoder.decode(compressedData);
  }
}

/**
 * Calculate compression ratio
 */
export function calculateCompressionRatio(original: string, compressed: Uint8Array): number {
  if (!original || compressed.length === 0) {
    return 1.0;
  }

  const originalSize = original.length;
  const compressedSize = compressed.length;

  return compressedSize / originalSize;
}

/**
 * Check if compression would be beneficial
 */
export function shouldCompress(data: string, threshold: number = 0.7): boolean {
  if (!data || data.length < 64) { // Don't compress small messages
    return false;
  }

  try {
    const compressed = compressMessage(data);
    const ratio = calculateCompressionRatio(data, compressed);

    // Compress if ratio is below threshold (smaller is better)
    return ratio < threshold;
  } catch {
    return false;
  }
}

/**
 * Get compression statistics
 */
export function getCompressionStats(original: string, compressed: Uint8Array): {
  originalSize: number;
  compressedSize: number;
  ratio: number;
  saved: number;
  beneficial: boolean;
} {
  const originalSize = original.length;
  const compressedSize = compressed.length;
  const ratio = calculateCompressionRatio(original, compressed);
  const saved = originalSize - compressedSize;
  const beneficial = ratio < 0.7; // 30% savings threshold

  return {
    originalSize,
    compressedSize,
    ratio,
    saved,
    beneficial
  };
}