export interface VapidKeyPair {
  publicKey: string; // Base64url-encoded 65-byte uncompressed P-256 EC point
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
}

export interface WebPushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface WebPushMessagePayload {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  icon?: string;
  badge?: string;
}

const textEncoder = new TextEncoder();

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, toArrayBuffer(data));
  return new Uint8Array(sig);
}

async function hkdfExpandSingle(prk: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const input = concatBytes(info, new Uint8Array([1]));
  const okm = await hmacSha256(prk, input);
  return okm.slice(0, length);
}

export async function generateVapidKeys(): Promise<VapidKeyPair> {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const publicKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
  const rawPublic = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
  return {
    publicKey: base64UrlEncode(rawPublic),
    publicKeyJwk,
    privateKeyJwk,
  };
}

async function buildVapidAuthorization(endpoint: string, vapidKeys: VapidKeyPair): Promise<string> {
  const audience = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const headerB64 = base64UrlEncode(textEncoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claimsB64 = base64UrlEncode(
    textEncoder.encode(
      JSON.stringify({
        aud: audience,
        exp,
        sub: 'mailto:notifications@markit.campus',
      })
    )
  );
  const unsigned = `${headerB64}.${claimsB64}`;
  const signingKey = await crypto.subtle.importKey(
    'jwk',
    vapidKeys.privateKeyJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const rawSig = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      signingKey,
      toArrayBuffer(textEncoder.encode(unsigned))
    )
  );
  // Ensure IEEE P1363 64-byte signature format (some runtimes already output 64 bytes, DER would start with 0x30)
  let jwtSigBytes = rawSig;
  if (rawSig.length > 64 && rawSig[0] === 0x30) {
    let idx = 2;
    if (rawSig[1] & 0x80) idx += rawSig[1] & 0x7f;
    if (rawSig[idx] === 0x02) {
      const rLen = rawSig[idx + 1];
      const rBytes = rawSig.slice(idx + 2, idx + 2 + rLen);
      idx = idx + 2 + rLen;
      if (rawSig[idx] === 0x02) {
        const sLen = rawSig[idx + 1];
        const sBytes = rawSig.slice(idx + 2, idx + 2 + sLen);
        const rOut = new Uint8Array(32);
        const sOut = new Uint8Array(32);
        rOut.set(rBytes.slice(-32), 32 - Math.min(32, rBytes.length));
        sOut.set(sBytes.slice(-32), 32 - Math.min(32, sBytes.length));
        jwtSigBytes = concatBytes(rOut, sOut);
      }
    }
  }
  const jwt = `${unsigned}.${base64UrlEncode(jwtSigBytes)}`;
  return `vapid t=${jwt}, k=${vapidKeys.publicKey}`;
}

async function encryptWebPushPayload(
  subscription: WebPushSubscriptionInput,
  plaintextJson: string
): Promise<Uint8Array> {
  const uaPublicBytes = base64UrlDecode(subscription.keys.p256dh);
  const authSecretBytes = base64UrlDecode(subscription.keys.auth);

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(uaPublicBytes),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const asKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const asPublicBytes = new Uint8Array(await crypto.subtle.exportKey('raw', asKeyPair.publicKey));
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaPublicKey }, asKeyPair.privateKey, 256)
  );

  // RFC 8291 Section 3.3: Derive IKM from ECDH shared secret + auth secret
  const prkKey = await hmacSha256(authSecretBytes, sharedSecret);
  const keyInfo = concatBytes(
    textEncoder.encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicBytes
  );
  const ikm = await hkdfExpandSingle(prkKey, keyInfo, 32);

  // RFC 8291 Section 3.4 / RFC 8188: Derive CEK & Nonce with random 16-byte salt
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmacSha256(salt, ikm);
  const cek = await hkdfExpandSingle(prk, textEncoder.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdfExpandSingle(prk, textEncoder.encode('Content-Encoding: nonce\0'), 12);

  const contentKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(cek),
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );

  const paddedPlaintext = concatBytes(textEncoder.encode(plaintextJson), new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(nonce) },
      contentKey,
      toArrayBuffer(paddedPlaintext)
    )
  );

  // RFC 8188 aes128gcm header: salt (16) + rs (4, BE) + idlen (1 = 65) + keyid (65)
  const rsHeader = new Uint8Array(5);
  const view = new DataView(rsHeader.buffer);
  view.setUint32(0, 4096, false);
  rsHeader[4] = asPublicBytes.length;

  return concatBytes(salt, rsHeader, asPublicBytes, ciphertext);
}

export async function sendWebPushNotification(
  subscription: WebPushSubscriptionInput,
  payload: WebPushMessagePayload,
  vapidKeys: VapidKeyPair
): Promise<{ ok: boolean; status: number; gone?: boolean }> {
  try {
    const [authorization, body] = await Promise.all([
      buildVapidAuthorization(subscription.endpoint, vapidKeys),
      encryptWebPushPayload(subscription, JSON.stringify(payload)),
    ]);

    const resp = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: authorization,
        TTL: '86400',
        Urgency: 'high',
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
      },
      body: toArrayBuffer(body),
    });

    const gone = resp.status === 404 || resp.status === 410;
    return { ok: resp.ok, status: resp.status, gone };
  } catch {
    return { ok: false, status: 0 };
  }
}
