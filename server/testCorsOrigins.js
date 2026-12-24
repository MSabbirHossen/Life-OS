// Verifies the production CORS allow-list, including the Capacitor app origins.
// Standalone script: node server/testCorsOrigins.js (no database needed: preflights end in cors()).
process.env.NODE_ENV = 'production';
process.env.VERCEL = '1'; // server.js must not start its own listener or connect to a database
process.env.CLIENT_ORIGIN = '';

const { default: app } = await import('./server.js');
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;

const preflight = async (origin) => {
  const res = await fetch(`${base}/api/dashboard`, {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization',
    },
  });
  return { status: res.status, allowOrigin: res.headers.get('access-control-allow-origin') };
};

const allowed = ['https://localhost', 'capacitor://localhost', 'https://lifeosclient.vercel.app', 'https://preview-abc.vercel.app'];
const blocked = ['https://evil.example.com', 'http://localhost', 'https://localhost:8443', 'capacitor://evil.example.com', 'https://localhost.evil.example.com'];

let failures = 0;
for (const origin of allowed) {
  const r = await preflight(origin);
  const ok = r.status === 204 && r.allowOrigin === origin;
  if (!ok) failures += 1;
  console.log(`${ok ? '✓' : '✗'} allowed  ${origin} -> ${r.status} ${r.allowOrigin}`);
}
for (const origin of blocked) {
  const r = await preflight(origin);
  const ok = r.allowOrigin !== origin && r.allowOrigin !== '*';
  if (!ok) failures += 1;
  console.log(`${ok ? '✓' : '✗'} blocked  ${origin} -> ${r.status} ${r.allowOrigin}`);
}
server.close();
console.log(failures ? `\n${failures} CORS checks failed` : '\nALL CORS ORIGIN CHECKS PASSED');
process.exit(failures ? 1 : 0);
