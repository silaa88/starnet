/* scripts/lib/trial-egress.cjs — how a TRIAL station reaches the world. Preloaded with `node --require` by scripts/company-live.mjs,
   never by the product.

   TRIAL_PROXY=1  a machine whose only way out is an HTTPS proxy (a cloud session). The station has no proxy support, and its web tools
     resolve every name themselves, which such a machine cannot do. Requests go to the proxy, which resolves the name and holds the
     allowlist. The station's own URL rules still run: a private, loopback or metadata address written in a URL is refused before anything
     is sent. A name that RESOLVES to a private address is the proxy's to refuse.
   TRIAL_OPENAI=http://127.0.0.1:n/v1  a rehearsal: what the station sends to api.openai.com goes to a stand-in on this computer. */
'use strict';
if (process.env.TRIAL_PROXY) {
  const undici = require('undici'), egress = require('../../sidecar/net/safe-egress.js');
  if (!(process.env.HTTPS_PROXY || process.env.https_proxy)) throw new Error('trial-egress: HTTPS_PROXY is not set');
  undici.setGlobalDispatcher(new undici.EnvHttpProxyAgent());
  const real = egress.resolveValidated;
  egress.resolveValidated = (target, opts) => real(target, Object.assign({}, opts, { lookup: null }));
  // web_search's hidden browser dials through a small proxy of the station's own. Here that one passes each tunnel on to the machine's
  // proxy, after the station's own URL rule; plain http and local pages are not served
  require('../../sidecar/tools/builtin/browser-proxy.js').startPinnedProxy = async ({ validate }) => {
    const http = require('node:http'), up = new URL(process.env.HTTPS_PROXY || process.env.https_proxy), socks = new Set(), refusals = []; let seq = 0;
    const server = http.createServer((_q, r) => { r.writeHead(403); r.end(); }), keep = s => { socks.add(s); s.once('close', () => socks.delete(s)); s.on('error', () => s.destroy()); return s; };
    server.on('connection', keep); server.on('clientError', (_e, s) => s.destroy());
    server.on('connect', (req, client, head) => {
      const no = (code, why) => { refusals.push({ host: req.url.replace(/:\d+$/, ''), reason: why, code: null, seq: ++seq }); client.end('HTTP/1.1 ' + code + ' Refused\r\nContent-Length: 0\r\n\r\n'); };
      try { if (!/^[^@/]+:443$/.test(req.url)) throw new Error('only https is served in a trial'); validate('https://' + req.url + '/'); } catch (e) { return no(403, String(e.message)); }
      const auth = up.username ? { 'Proxy-Authorization': 'Basic ' + Buffer.from(decodeURIComponent(up.username) + ':' + decodeURIComponent(up.password)).toString('base64') } : {};
      const q = http.request({ host: up.hostname, port: up.port || 80, method: 'CONNECT', path: req.url, headers: Object.assign({ Host: req.url }, auth) });
      q.on('error', e => no(502, String(e.message))); q.on('response', r => no(502, 'the proxy answered ' + r.statusCode));
      q.on('connect', (r, sock) => { if (r.statusCode !== 200) { sock.destroy(); return no(502, 'the proxy answered ' + r.statusCode); } keep(sock); client.on('close', () => sock.destroy()); sock.on('close', () => client.destroy());
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n'); if (head.length) sock.write(head); client.pipe(sock); sock.pipe(client); });
      q.end();
    });
    await new Promise((ok, bad) => { server.once('error', bad); server.listen(0, '127.0.0.1', ok); });
    return { port: server.address().port, listening: () => server.listening, allowLocal() {}, refusalMark: () => seq, refusalsSince: m => refusals.filter(r => r.seq > Number(m || 0)),
      close: () => new Promise(ok => { server.close(() => ok()); for (const x of socks) x.destroy(); }) };
  };
}
const base = process.env.TRIAL_OPENAI;
if (base) {
  if (!/^http:\/\/127\.0\.0\.1:\d+\/v1$/.test(base)) throw new Error('trial-egress: a rehearsal stand-in runs on this computer');
  const real = globalThis.fetch, OPENAI = 'https://api.openai.com/v1';
  globalThis.fetch = (url, opts) => real(typeof url === 'string' && url.startsWith(OPENAI) ? base + url.slice(OPENAI.length) : url, opts);
}
