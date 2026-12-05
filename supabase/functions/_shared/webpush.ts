// Web Push sem biblioteca: a criptografia do RFC 8291 (aes128gcm) e a assinatura
// VAPID do RFC 8292, só com WebCrypto. Roda no Deno das Edge Functions e no Node
// dos testes (src/tests/webpush.test.ts confere com o exemplo do próprio RFC).

export interface PushTarget {
  endpoint: string;
  /** Chave pública do aparelho (base64url, 65 bytes sem compressão) */
  p256dh: string;
  /** Segredo de autenticação do aparelho (base64url, 16 bytes) */
  auth: string;
}

export interface VapidKeys {
  /** Pública, base64url, 65 bytes sem compressão (a mesma que o app usa para se inscrever) */
  publicKey: string;
  /** Privada, base64url, 32 bytes (o "d" da chave P-256) */
  privateKey: string;
}

const enc = new TextEncoder();
// Cópia em ArrayBuffer próprio: o WebCrypto do Node e do Deno aceitam sem reclamar de tipo
const buf = (b: Uint8Array): ArrayBuffer => b.slice().buffer as ArrayBuffer;

export function b64uToBytes(s: string): Uint8Array {
  const clean = s.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(clean + '='.repeat((4 - (clean.length % 4)) % 4));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function bytesToB64u(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

function ecJwk(d: Uint8Array, pub: Uint8Array): JsonWebKey {
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('chave pública inválida');
  return { kty: 'EC', crv: 'P-256', d: bytesToB64u(d), x: bytesToB64u(pub.slice(1, 33)), y: bytesToB64u(pub.slice(33, 65)), ext: true };
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', buf(ikm), 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: buf(salt), info: buf(info) }, key, length * 8);
  return new Uint8Array(bits);
}

/** Chaves do servidor para um envio: novas a cada mensagem (o teste passa as do RFC) */
export interface SenderKeys {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
}

async function newSenderKeys(): Promise<{ publicKey: Uint8Array; key: CryptoKey }> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const publicKey = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  return { publicKey, key: pair.privateKey };
}

/**
 * Corpo criptografado de uma mensagem push (RFC 8291, um registro só).
 * `salt` e `sender` só existem para o teste com os valores do RFC.
 */
export async function encryptPayload(
  plaintext: Uint8Array,
  target: Pick<PushTarget, 'p256dh' | 'auth'>,
  fixed: { salt?: Uint8Array; sender?: SenderKeys } = {}
): Promise<Uint8Array> {
  const uaPublic = b64uToBytes(target.p256dh);
  const authSecret = b64uToBytes(target.auth);
  if (plaintext.length > 3993) throw new Error('mensagem grande demais para um push');

  const sender = fixed.sender
    ? {
        publicKey: fixed.sender.publicKey,
        key: await crypto.subtle.importKey('jwk', ecJwk(fixed.sender.privateKey, fixed.sender.publicKey), { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']),
      }
    : await newSenderKeys();
  const uaKey = await crypto.subtle.importKey('raw', buf(uaPublic), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, sender.key, 256));

  // IKM = HKDF(auth_secret, ecdh_secret, "WebPush: info" || 0x00 || ua_public || as_public, 32)
  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, sender.publicKey);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);

  const salt = fixed.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  // Registro único: o texto, o delimitador 0x02 e nada de enchimento
  const aes = await crypto.subtle.importKey('raw', buf(cek), 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: buf(nonce) }, aes, buf(concat(plaintext, new Uint8Array([2])))));

  // Cabeçalho: salt (16) || tamanho do registro (4096, 4 bytes) || 65 || as_public
  const header = concat(salt, new Uint8Array([0, 0, 16, 0, 65]), sender.publicKey);
  return concat(header, cipher);
}

/** Cabeçalho Authorization do VAPID (RFC 8292), válido por 12 horas */
export async function vapidAuthorization(endpoint: string, vapid: VapidKeys, subject: string, now: number = Date.now()): Promise<string> {
  const json = (o: unknown) => bytesToB64u(enc.encode(JSON.stringify(o)));
  const unsigned = `${json({ typ: 'JWT', alg: 'ES256' })}.${json({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`;
  const key = await crypto.subtle.importKey(
    'jwk',
    ecJwk(b64uToBytes(vapid.privateKey), b64uToBytes(vapid.publicKey)),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  // O WebCrypto já devolve a assinatura no formato do JWT (r || s, 64 bytes)
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, buf(enc.encode(unsigned))));
  return `vapid t=${unsigned}.${bytesToB64u(sig)}, k=${vapid.publicKey}`;
}

export interface PushResult {
  status: number;
  /** O aparelho cancelou a inscrição (404/410): apagar a linha */
  gone: boolean;
  detail: string;
}

/** Envia uma mensagem (texto JSON) para um aparelho */
export async function sendPush(
  target: PushTarget,
  payload: string,
  vapid: VapidKeys,
  subject: string,
  opts: { ttl?: number; urgency?: 'very-low' | 'low' | 'normal' | 'high'; topic?: string } = {}
): Promise<PushResult> {
  const body = await encryptPayload(enc.encode(payload), target);
  const headers: Record<string, string> = {
    Authorization: await vapidAuthorization(target.endpoint, vapid, subject),
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: String(opts.ttl ?? 3600),
    Urgency: opts.urgency ?? 'normal',
  };
  if (opts.topic) headers.Topic = opts.topic;
  try {
    const res = await fetch(target.endpoint, { method: 'POST', headers, body: buf(body) });
    const detail = res.ok ? '' : (await res.text().catch(() => '')).slice(0, 200);
    return { status: res.status, gone: res.status === 404 || res.status === 410, detail };
  } catch (e) {
    return { status: 0, gone: false, detail: String(e).slice(0, 200) };
  }
}
