import { describe, expect, it } from 'vitest';
import { b64uToBytes, bytesToB64u, encryptPayload, vapidAuthorization } from '../../supabase/functions/_shared/webpush.ts';
import { reminderMessage, type ReminderRow } from '../../supabase/functions/_shared/reminders.ts';

const enc = new TextEncoder();
const ab = (b: Uint8Array): ArrayBuffer => b.slice().buffer as ArrayBuffer;

// Exemplo da seção 5 e do apêndice A do RFC 8291
const RFC = {
  plaintext: 'When I grow up, I want to be a watermelon',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  asPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  body:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml' +
    'mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT' +
    'pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

/** O lado do aparelho: abre a mensagem com a chave privada dele (RFC 8291, seção 3) */
async function decrypt(body: Uint8Array, uaPrivate: CryptoKey, uaPublic: Uint8Array, auth: Uint8Array): Promise<string> {
  const salt = body.slice(0, 16);
  const idlen = body[20];
  const asPublic = body.slice(21, 21 + idlen);
  const cipher = body.slice(21 + idlen);
  const asKey = await crypto.subtle.importKey('raw', ab(asPublic), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, uaPrivate, 256));
  const hk = async (s: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) =>
    new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: 'HKDF', hash: 'SHA-256', salt: ab(s), info: ab(info) },
        await crypto.subtle.importKey('raw', ab(ikm), 'HKDF', false, ['deriveBits']),
        n * 8
      )
    );
  const keyInfo = new Uint8Array([...enc.encode('WebPush: info\0'), ...uaPublic, ...asPublic]);
  const ikm = await hk(auth, ecdh, keyInfo, 32);
  const cek = await hk(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hk(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', ab(cek), 'AES-GCM', false, ['decrypt']);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ab(nonce) }, key, ab(cipher)));
  expect(plain[plain.length - 1]).toBe(2); // delimitador do último registro
  return new TextDecoder().decode(plain.slice(0, -1));
}

describe('web push: criptografia (RFC 8291)', () => {
  it('gera exatamente o corpo do exemplo do RFC', async () => {
    const body = await encryptPayload(enc.encode(RFC.plaintext), { p256dh: RFC.uaPublic, auth: RFC.auth }, {
      salt: b64uToBytes(RFC.salt),
      sender: { publicKey: b64uToBytes(RFC.asPublic), privateKey: b64uToBytes(RFC.asPrivate) },
    });
    expect(bytesToB64u(body)).toBe(RFC.body);
  });

  it('o aparelho abre uma mensagem com chaves novas', async () => {
    const ua = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
    const uaPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const text = JSON.stringify({ title: '[Sistema] A missão diária chegou', body: 'Três missões aguardam por você.' });
    const body = await encryptPayload(enc.encode(text), { p256dh: bytesToB64u(uaPublic), auth: bytesToB64u(auth) });
    expect(await decrypt(body, ua.privateKey, uaPublic, auth)).toBe(text);
    // Cada envio usa sal e chave novos
    const again = await encryptPayload(enc.encode(text), { p256dh: bytesToB64u(uaPublic), auth: bytesToB64u(auth) });
    expect(bytesToB64u(again)).not.toBe(bytesToB64u(body));
  });
});

describe('web push: assinatura VAPID (RFC 8292)', () => {
  it('assina para a origem do endpoint e a assinatura confere com a chave pública', async () => {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
    const vapid = { publicKey: bytesToB64u(pub), privateKey: jwk.d! };
    const now = Date.parse('2026-12-05T12:00:00Z');
    const header = await vapidAuthorization('https://web.push.apple.com/QGuQyavXutnMtjNj?x=1', vapid, 'https://making-legends.vercel.app', now);

    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header)!;
    expect(m).not.toBeNull();
    expect(m[4]).toBe(vapid.publicKey);
    const claims = JSON.parse(new TextDecoder().decode(b64uToBytes(m[2])));
    expect(claims).toEqual({ aud: 'https://web.push.apple.com', exp: now / 1000 + 12 * 3600, sub: 'https://making-legends.vercel.app' });
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pair.publicKey,
      ab(b64uToBytes(m[3])),
      ab(enc.encode(`${m[1]}.${m[2]}`))
    );
    expect(ok).toBe(true);
  });
});

describe('texto dos lembretes do servidor', () => {
  const row = (o: Partial<ReminderRow>): ReminderRow => ({
    endpoint: 'e',
    p256dh: 'p',
    auth: 'a',
    user_id: 'u',
    slot: 'morning',
    local_date: '2026-12-05',
    streak: 4,
    day: null,
    pending: 3,
    total: 5,
    ...o,
  });

  it('manhã: missões pendentes, meta e sequência; nada se a meta já foi batida', () => {
    expect(reminderMessage(row({ day: { xpEarned: 0, xpTarget: 100, completed: false, goal: 0.6 } }))!.body).toBe(
      '3 missões aguardam por você. Meta do dia: 60 XP. Sequência atual: 4 dias.'
    );
    expect(reminderMessage(row({ pending: 1, streak: 0 }))!.body).toBe('1 missão aguarda por você.');
    expect(reminderMessage(row({ day: { completed: true } }))).toBeNull();
    expect(reminderMessage(row({ pending: 0 }))).toBeNull();
  });

  it('noite: quanto falta e o risco para a sequência', () => {
    const late = reminderMessage(row({ slot: 'evening', day: { xpEarned: 20, xpTarget: 100, completed: false } }))!;
    expect(late.title).toBe('[Sistema] Aviso: missão diária incompleta');
    expect(late.body).toBe('Faltam 30 XP. Se não concluir hoje, sua sequência de 4 dias corre risco.');
    expect(reminderMessage(row({ slot: 'evening', streak: 0 }))!.body).toBe(
      'Você ainda não marcou nenhuma missão hoje. Ainda dá tempo de cumprir a missão de hoje.'
    );
    expect(reminderMessage(row({ slot: 'evening', streak: 1, day: { completed: true }, pending: 2 }))!.body).toBe(
      'Sequência garantida. Ainda dá tempo de concluir mais 2 missões e ganhar XP extra.'
    );
    expect(reminderMessage(row({ slot: 'evening', day: { completed: true }, pending: 0 }))).toBeNull();
  });
});
