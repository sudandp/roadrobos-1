import { assert, assertEquals, assertRejects, assertStringIncludes } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { buildMessage, parseAddress, sendMail, type SmtpConfig } from './smtp.ts';

const cfg: SmtpConfig = { host: '127.0.0.1', port: 0, user: 'bookings@roadrobos.com', pass: 'secret', from: "RoAd RoBo's <bookings@roadrobos.com>" };
const mail = { to: ['rider@example.com'], subject: 'Booking confirmed ₹62', text: 'Hi\n.\nbye', html: '<p>Hi</p>' };

/** Fake SMTP server over plain TCP that records commands and the message. */
function fakeServer(authReply = '235 ok') {
  const listener = Deno.listen({ hostname: '127.0.0.1', port: 0 });
  const seen: string[] = [];
  let data = '';
  const done = (async () => {
    const conn = await listener.accept();
    const enc = new TextEncoder();
    const say = (s: string) => conn.write(enc.encode(`${s}\r\n`));
    await say('220 mail.test ESMTP');
    let buf = '';
    let inData = false;
    const chunk = new Uint8Array(4096);
    loop: while (true) {
      const n = await conn.read(chunk);
      if (n === null) break;
      buf += new TextDecoder().decode(chunk.subarray(0, n));
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 2);
        if (inData) {
          if (line === '.') { inData = false; await say('250 queued'); } else data += `${line}\r\n`;
          continue;
        }
        seen.push(line);
        if (line.startsWith('EHLO')) await say('250-mail.test\r\n250-AUTH LOGIN PLAIN\r\n250 SIZE 1000');
        else if (line === 'AUTH LOGIN') await say('334 VXNlcm5hbWU6');
        else if (seen.length === 3) await say('334 UGFzc3dvcmQ6');
        else if (seen.length === 4) await say(authReply);
        else if (line === 'DATA') { inData = true; await say('354 go'); }
        else if (line === 'QUIT') { await say('221 bye'); break loop; }
        else await say('250 ok');
      }
    }
    conn.close();
    listener.close();
  })();
  const port = (listener.addr as Deno.NetAddr).port;
  return { connect: () => Deno.connect({ hostname: '127.0.0.1', port }), seen, getData: () => data, done };
}

Deno.test('sendMail speaks SMTP: EHLO, AUTH LOGIN, envelope, DATA', async () => {
  const srv = fakeServer();
  await sendMail(cfg, mail, srv.connect);
  await srv.done;
  assertEquals(srv.seen[0], 'EHLO roadrobos.com');
  assertEquals(srv.seen[1], 'AUTH LOGIN');
  assertEquals(atob(srv.seen[2]), 'bookings@roadrobos.com');
  assertEquals(atob(srv.seen[3]), 'secret');
  assertEquals(srv.seen[4], 'MAIL FROM:<bookings@roadrobos.com>');
  assertEquals(srv.seen[5], 'RCPT TO:<rider@example.com>');
  assertStringIncludes(srv.getData(), 'Subject: =?UTF-8?B?');
  assertStringIncludes(srv.getData(), 'multipart/alternative');
});

Deno.test('sendMail rejects when authentication fails', async () => {
  const srv = fakeServer('535 Incorrect authentication data');
  await assertRejects(() => sendMail(cfg, mail, srv.connect), Error, 'SMTP 535');
  await srv.done.catch(() => {});
});

Deno.test('buildMessage strips header injection and base64-encodes bodies', () => {
  const msg = buildMessage(cfg, { ...mail, subject: 'Hi\r\nBcc: evil@x.com' }, new Date(0), 'id1');
  assert(!/\r\nBcc:/.test(msg));
  assertStringIncludes(msg, 'Message-ID: <id1@roadrobos.com>');
  assert(!msg.split('\r\n').includes('.'));
});

Deno.test('parseAddress splits display name and address', () => {
  assertEquals(parseAddress("RoAd RoBo's <a@b.com>"), { name: "RoAd RoBo's", address: 'a@b.com' });
  assertEquals(parseAddress('a@b.com'), { name: '', address: 'a@b.com' });
});
