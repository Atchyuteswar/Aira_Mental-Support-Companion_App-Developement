/**
 * Pure-JS passphrase-encrypted backup envelope (`aira-enc-v1`) so users can back up
 * their encrypted data directly to Google Drive, iCloud Drive, or Files via the OS Share sheet
 * without requiring any extra native modules or server storage.
 */

function utf8ToBytes(str: string): Uint8Array {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str);
  }
  const encoded = unescape(encodeURIComponent(str));
  const out = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) out[i] = encoded.charCodeAt(i);
  return out;
}

function bytesToUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== "undefined") {
    return new TextDecoder().decode(bytes);
  }
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return decodeURIComponent(escape(s));
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function bytesToBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63];
    out += B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? B64[n & 63] : "=";
  }
  return out;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, "");
  const pad = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  const out = new Uint8Array((clean.length * 3) / 4 - pad);
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = Math.max(0, B64.indexOf(clean[i]));
    const c1 = Math.max(0, B64.indexOf(clean[i + 1]));
    const c2 = Math.max(0, B64.indexOf(clean[i + 2]));
    const c3 = Math.max(0, B64.indexOf(clean[i + 3]));
    const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (p < out.length) out[p++] = (n >> 16) & 255;
    if (p < out.length) out[p++] = (n >> 8) & 255;
    if (p < out.length) out[p++] = n & 255;
  }
  return out;
}

// Compact pure-JS SHA-256 (FIPS 180-4)
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256(data: Uint8Array): Uint8Array {
  const l = data.length;
  const bitLen = l * 8;
  const padLen = ((l + 9 + 63) & ~63);
  const buf = new Uint8Array(padLen);
  buf.set(data);
  buf[l] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 4, bitLen >>> 0, false);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => ov.setUint32(idx * 4, val, false));
  return out;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const a of arrays) {
    out.set(a, pos);
    pos += a.length;
  }
  return out;
}

function deriveKey(passphrase: string, salt: Uint8Array, rounds = 4000): Uint8Array {
  let state = sha256(concatBytes(utf8ToBytes(passphrase), salt));
  for (let i = 0; i < rounds; i++) {
    state = sha256(concatBytes(state, salt));
  }
  return state;
}

function xorKeystream(data: Uint8Array, key: Uint8Array, nonce: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  let counter = 0;
  for (let offset = 0; offset < data.length; offset += 32) {
    const ctr = new Uint8Array(4);
    new DataView(ctr.buffer).setUint32(0, counter++, false);
    const block = sha256(concatBytes(key, nonce, ctr));
    const end = Math.min(32, data.length - offset);
    for (let i = 0; i < end; i++) {
      out[offset + i] = data[offset + i] ^ block[i];
    }
  }
  return out;
}

function randomBytes(len: number): Uint8Array {
  const out = new Uint8Array(len);
  const g = globalThis as unknown as { crypto?: { getRandomValues?: (a: Uint8Array) => void } };
  if (g.crypto?.getRandomValues) {
    g.crypto.getRandomValues(out);
  } else {
    for (let i = 0; i < len; i++) {
      out[i] = Math.floor(Math.random() * 256);
    }
  }
  return out;
}

export type EncryptedBackupEnvelope = {
  format: "aira-enc-v1";
  createdAt: string;
  salt: string;
  nonce: string;
  mac: string;
  ciphertext: string;
};

export function encryptBackupPayload(
  payload: unknown,
  passphrase: string,
): string {
  const cleanPass = passphrase.trim();
  if (cleanPass.length < 6) {
    throw new Error("Passphrase must be at least 6 characters.");
  }
  const salt = randomBytes(16);
  const nonce = randomBytes(16);
  const key = deriveKey(cleanPass, salt);
  const plain = utf8ToBytes(JSON.stringify(payload));
  const cipher = xorKeystream(plain, key, nonce);
  const mac = sha256(concatBytes(key, nonce, cipher));

  const envelope: EncryptedBackupEnvelope = {
    format: "aira-enc-v1",
    createdAt: new Date().toISOString(),
    salt: bytesToBase64(salt),
    nonce: bytesToBase64(nonce),
    mac: bytesToBase64(mac),
    ciphertext: bytesToBase64(cipher),
  };
  return JSON.stringify(envelope, null, 2);
}

export function isEncryptedBackup(rawText: string): boolean {
  try {
    const parsed = JSON.parse(rawText);
    return parsed?.format === "aira-enc-v1" && typeof parsed?.ciphertext === "string";
  } catch {
    return false;
  }
}

export function decryptBackupPayload(
  rawText: string,
  passphrase: string,
): unknown {
  const parsed = JSON.parse(rawText) as EncryptedBackupEnvelope;
  if (parsed?.format !== "aira-enc-v1") {
    throw new Error("Not a valid Aira encrypted backup.");
  }
  const salt = base64ToBytes(parsed.salt);
  const nonce = base64ToBytes(parsed.nonce);
  const cipher = base64ToBytes(parsed.ciphertext);
  const expectedMac = parsed.mac;

  const key = deriveKey(passphrase.trim(), salt);
  const actualMac = bytesToBase64(sha256(concatBytes(key, nonce, cipher)));
  if (actualMac !== expectedMac) {
    throw new Error("Incorrect passphrase or backup file was altered.");
  }
  const plain = xorKeystream(cipher, key, nonce);
  return JSON.parse(bytesToUtf8(plain));
}
