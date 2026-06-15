#!/usr/bin/env node
// Zero-dependency dev server: no-cache + correct MIME (so .glb/.js/.webp work).
// This is ONLY for local dev (`npm run dev`). For production, deploy the folder
// to any static host (Netlify / Cloudflare Pages / Vercel) — no server needed.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 8123;
const ROOT = process.cwd();
const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json",
  ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".bin": "application/octet-stream",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".svg": "image/svg+xml", ".wasm": "application/wasm", ".ico": "image/x-icon",
};

http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end("forbidden"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(data);
  });
}).listen(PORT, () => console.log(`\n  Gaurang's Town → http://localhost:${PORT}\n`));
