// Minimal SMTP client (implicit TLS on port 465, AUTH LOGIN) for sending
// booking emails through the cPanel mailbox. No third-party dependency, so
// nothing can break at import time. Supabase Edge Functions block port 587,
// so STARTTLS is intentionally not supported.

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string; // "Name <addr@domain>" or "addr@domain"
}

export interface Mail {
  to: string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

type Conn = Deno.Conn;
type Connect = (cfg: SmtpConfig) => Promise<Conn>;

const enc = new TextEncoder();
const dec = new TextDecoder();

const b64 = (s: string) => {
  const bytes = enc.encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const wrap76 = (s: string) => s.replace(/.{1,76}/g, '$&\r\n');
/** RFC 2047 encoded-word, so ₹ and non-ASCII names survive in headers. */
const encodeHeader = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
const noCrlf = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

/** "RoAd RoBo's <a@b.com>" → { name, address } */
export function parseAddress(value: string): { name: string; address: string } {
  const m = /^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/.exec(value);
  if (m) return { name: m[1].replace(/^"|"$/g, ''), address: m[2] };
  return { name: '', address: value.trim() };
}

const formatAddress = (value: string) => {
  const { name, address } = parseAddress(value);
  return name ? `${encodeHeader(noCrlf(name))} <${address}>` : address;
};

export function buildMessage(cfg: SmtpConfig, mail: Mail, date = new Date(), id: string = crypto.randomUUID()): string {
  const boundary = `rr-${id}`;
  const domain = parseAddress(cfg.from).address.split('@')[1] || cfg.host;
  const headers = [
    `From: ${formatAddress(cfg.from)}`,
    `To: ${mail.to.join(', ')}`,
    ...(mail.replyTo ? [`Reply-To: ${noCrlf(mail.replyTo)}`] : []),
    `Subject: ${encodeHeader(noCrlf(mail.subject))}`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${id}@${domain}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];
  const part = (type: string, body: string) =>
    [`--${boundary}`, `Content-Type: ${type}; charset=UTF-8`, 'Content-Transfer-Encoding: base64', '', wrap76(b64(body))].join('\r\n');
  // Base64 bodies never contain a line that is just ".", so no dot-stuffing is needed.
  return [...headers, '', part('text/plain', mail.text), part('text/html', mail.html), `--${boundary}--`, ''].join('\r\n');
}

class SmtpSession {
  private buf = '';
  constructor(private conn: Conn) {}

  /** Reads one (possibly multi-line) reply and checks its code. */
  async expect(ok: number[]): Promise<string> {
    const chunk = new Uint8Array(4096);
    while (true) {
      const lines = this.buf.split('\r\n');
      // A reply ends with a line "NNN text" (space, not dash, after the code).
      const end = lines.findIndex((l, i) => i < lines.length - 1 && /^\d{3}(?: |$)/.test(l));
      if (end >= 0) {
        const reply = lines.slice(0, end + 1).join('\n');
        this.buf = lines.slice(end + 1).join('\r\n');
        const code = Number(lines[end].slice(0, 3));
        if (!ok.includes(code)) throw new Error(`SMTP ${code}: ${lines[end].slice(4, 200)}`);
        return reply;
      }
      const n = await this.conn.read(chunk);
      if (n === null) throw new Error('SMTP connection closed');
      this.buf += dec.decode(chunk.subarray(0, n), { stream: true });
    }
  }

  async write(data: string) {
    const bytes = enc.encode(data);
    let off = 0;
    while (off < bytes.length) off += await this.conn.write(bytes.subarray(off));
  }

  async cmd(line: string, ok: number[]) {
    await this.write(`${line}\r\n`);
    return this.expect(ok);
  }
}

const connectTls: Connect = (cfg) => Deno.connectTls({ hostname: cfg.host, port: cfg.port });

export async function sendMail(cfg: SmtpConfig, mail: Mail, connect: Connect = connectTls, timeoutMs = 20_000): Promise<void> {
  if (mail.to.length === 0) return;
  const conn = await connect(cfg);
  const timer = setTimeout(() => {
    try { conn.close(); } catch { /* already closed */ }
  }, timeoutMs);
  try {
    const s = new SmtpSession(conn);
    await s.expect([220]);
    await s.cmd(`EHLO ${parseAddress(cfg.from).address.split('@')[1] || 'localhost'}`, [250]);
    await s.cmd('AUTH LOGIN', [334]);
    await s.cmd(b64(cfg.user), [334]);
    await s.cmd(b64(cfg.pass), [235]);
    await s.cmd(`MAIL FROM:<${parseAddress(cfg.from).address}>`, [250]);
    for (const rcpt of mail.to) await s.cmd(`RCPT TO:<${rcpt}>`, [250, 251]);
    await s.cmd('DATA', [354]);
    await s.write(buildMessage(cfg, mail));
    await s.cmd('.', [250]);
    await s.cmd('QUIT', [221]).catch(() => {});
  } finally {
    clearTimeout(timer);
    try { conn.close(); } catch { /* already closed by timeout */ }
  }
}
