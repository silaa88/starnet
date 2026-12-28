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
}
const base = process.env.TRIAL_OPENAI;
if (base) {
  if (!/^http:\/\/127\.0\.0\.1:\d+\/v1$/.test(base)) throw new Error('trial-egress: a rehearsal stand-in runs on this computer');
  const real = globalThis.fetch, OPENAI = 'https://api.openai.com/v1';
  globalThis.fetch = (url, opts) => real(typeof url === 'string' && url.startsWith(OPENAI) ? base + url.slice(OPENAI.length) : url, opts);
}
