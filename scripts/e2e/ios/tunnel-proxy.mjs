// The iOS run (.github/workflows/e2e-ios.yml): the local stack and the bots run on a Linux job
// (macOS runners have no Docker) behind HTTPS tunnels; on the Mac this proxy listens where the
// simulator and Maestro expect them (127.0.0.1:54321, :8787, :8788) and forwards to a tunnel,
// HTTP requests and WebSocket upgrades (Realtime) alike, with the tunnel's Host. The app and the
// flows keep their local addresses, so the server's local-only rules (signed photo URLs,
// devProject.ts → deviceReachableUrl) work as on the Android emulator.
//
// Usage: node tunnel-proxy.mjs <port> <https origin>
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';

const [port, origin] = process.argv.slice(2);
const target = new URL(origin);
const agent = new https.Agent({ keepAlive: true, maxSockets: 64 });

const server = http.createServer((req, res) => {
  const headers = { ...req.headers, host: target.host };
  const out = https.request(
    { host: target.hostname, port: 443, method: req.method, path: req.url, headers, agent },
    (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
    },
  );
  out.on('error', (e) => {
    console.error(`${req.method} ${req.url}: ${e.message}`);
    if (!res.headersSent) res.writeHead(502);
    res.end();
  });
  req.pipe(out);
});

server.on('upgrade', (req, socket, head) => {
  const up = tls.connect({ host: target.hostname, port: 443, servername: target.hostname }, () => {
    const lines = [`${req.method} ${req.url} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const name = req.rawHeaders[i];
      const value = name.toLowerCase() === 'host' ? target.host : req.rawHeaders[i + 1];
      lines.push(`${name}: ${value}`);
    }
    up.write(lines.join('\r\n') + '\r\n\r\n');
    if (head?.length) up.write(head);
    up.pipe(socket);
    socket.pipe(up);
  });
  const close = () => {
    up.destroy();
    socket.destroy();
  };
  up.on('error', (e) => {
    console.error(`upgrade ${req.url}: ${e.message}`);
    close();
  });
  socket.on('error', close);
});

server.listen(Number(port), '127.0.0.1', () => {
  console.log(`127.0.0.1:${port} → ${target.origin}`);
});
