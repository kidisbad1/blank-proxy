import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { logging, server as wisp } from "@mercuryworkshop/wisp-js/server";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { libcurlPath } from "@mercuryworkshop/libcurl-transport";
import { baremuxPath } from "@mercuryworkshop/bare-mux/node";

const publicPath = fileURLToPath(new URL("./public/", import.meta.url));
const port = Number(process.env.PORT) || 8080;
const host = process.env.HOST || (process.env.RENDER ? "0.0.0.0" : "127.0.0.1");

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

// Mount the proxy engine files under the routes Scramjet expects.
const mounts = [
  ["/scram/", scramjetPath],
  ["/libcurl/", libcurlPath],
  ["/baremux/", baremuxPath],
  ["/", publicPath],
].map(([prefix, dir]) => ({ prefix, dir: resolve(dir) }));

logging.set_level(logging.NONE);
Object.assign(wisp.options, {
  allow_udp_streams: false,
  dns_servers: ["1.1.1.3", "1.0.0.3"],
});

function resolveFile(pathname) {
  for (const { prefix, dir } of mounts) {
    if (!pathname.startsWith(prefix)) continue;

    let relative;
    try {
      relative = decodeURIComponent(pathname.slice(prefix.length));
    } catch {
      return null;
    }

    const file = resolve(dir, relative.replace(/^[/\\]+/, ""));
    if (file !== dir && !file.startsWith(dir + sep)) return null;
    return { file, mounted: prefix };
  }
  return null;
}

const server = createServer(async (req, res) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end("Method not allowed");
    return;
  }

  let pathname;
  try {
    pathname = new URL(req.url, "http://proxy.local").pathname;
  } catch {
    res.writeHead(400);
    res.end("Bad request");
    return;
  }

  if (pathname === "/") pathname = "/index.html";

  const found = resolveFile(pathname);
  if (!found) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  try {
    let file = found.file;
    let info = await stat(file);
    if (info.isDirectory()) {
      file = resolve(file, "index.html");
      info = await stat(file);
    }
    if (!info.isFile()) throw new Error("Not a file");

    const type = mime[extname(file).toLowerCase()] || "application/octet-stream";
    const isEngine = found.mounted !== "/";
    const headers = {
      "Content-Type": type,
      "Content-Length": info.size,
      "Cache-Control": isEngine ? "public, max-age=86400" : "no-cache",
    };

    res.writeHead(200, headers);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    res.end(await readFile(file));
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
});

server.on("upgrade", (req, socket, head) => {
  let pathname = "";
  try {
    pathname = new URL(req.url, "http://proxy.local").pathname;
  } catch {
    socket.destroy();
    return;
  }

  if (pathname === "/wisp/") wisp.routeRequest(req, socket, head);
  else socket.destroy();
});

server.listen(port, host, () => {
  console.log(`Proxy ready at http://${host === "0.0.0.0" ? "localhost" : host}:${port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
