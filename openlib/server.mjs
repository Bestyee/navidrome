import { createServer, request } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { fileURLToPath } from "node:url";
import { extname, join } from "node:path";
import { pipeline } from "node:stream";

const host = "127.0.0.1";
const port = 4534;
const origin = "http://" + host + ":" + port;
const upstream = "http://" + host + ":4533";
const build = fileURLToPath(new URL("../ui/build/", import.meta.url));
const mime = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".svg": "image/svg+xml",
  ".html": "text/html",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".json": "application/json",
  ".xml": "application/xml",
  ".txt": "text/plain",
};

function fail(res, status, message) {
  if (res.headersSent) return res.destroy();
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(message);
}

async function page(res) {
  // Only take server-generated configuration. The scripts and styles belong to this build.
  const response = await fetch(upstream + "/app/", {
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error("backend unavailable");
  const source = await response.text();
  const value = (name) => {
    const line = source
      .split("\n")
      .find((s) => s.trimStart().startsWith("window." + name + " = "));
    if (!line) throw Error("configuration not found");
    const data = JSON.parse(
      line
        .slice(line.indexOf("=") + 1)
        .trim()
        .replace(/;$/, ""),
    );
    return JSON.stringify(data).replaceAll("<", "\\u003c");
  };
  const config = value("__APP_CONFIG__");
  const share = value("__SHARE_INFO__");
  const template = await readFile(join(build, "index.html"), "utf8");
  const html = template
    .replace(/\{\{\s*\.AppConfig\s*\}\}/g, () => config)
    .replace(/\{\{\s*\.ShareInfo\s*\}\}/g, () => share)
    .replace(/\{\{\s*\.Version\s*\}\}/g, "OpenLib")
    .replace(/\{\{\s*\.Share\w*\s*\}\}/g, "");
  if (!html.includes(config)) throw Error("unsupported frontend template");
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(html);
}

function forward(req, res) {
  const headers = { ...req.headers, host: host + ":4533" };
  if (headers.origin) headers.origin = upstream;
  for (const key of [
    "connection",
    "proxy-authorization",
    "forwarded",
    "upgrade",
  ])
    delete headers[key];
  for (const key of Object.keys(headers))
    if (key.startsWith("x-forwarded-")) delete headers[key];
  const proxy = request(
    { hostname: host, port: 4533, path: req.url, method: req.method, headers },
    (backend) => {
      const out = { ...backend.headers };
      delete out.connection;
      delete out["access-control-allow-origin"];
      if (out.location?.startsWith(upstream + "/"))
        out.location = origin + out.location.slice(upstream.length);
      res.writeHead(backend.statusCode, out);
      pipeline(backend, res, () => {});
    },
  );
  res.on("close", () => proxy.destroy());
  proxy.on("error", () => fail(res, 502, "Navidrome is offline."));
  req.pipe(proxy);
}

const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  if (
    req.headers.host !== host + ":" + port ||
    (req.headers.origin && req.headers.origin !== origin)
  ) {
    return fail(res, 403, "Local access only");
  }
  const path = req.url.split("?")[0];
  if (/^\/(api|auth|rest|backgrounds|share)(\/|$)/.test(path))
    return forward(req, res);
  if (!["GET", "HEAD"].includes(req.method))
    return fail(res, 405, "Method not allowed");
  if (path === "/openlib/health") return res.end("openlib-immersive-v1");
  if (path === "/" || path === "/app") {
    res.writeHead(302, { Location: "/app/" });
    return res.end();
  }
  if (path === "/app/" || path === "/app/index.html") {
    try {
      await page(res);
    } catch {
      fail(
        res,
        502,
        "请先启动原版 Navidrome（127.0.0.1:4533），确认版本兼容并重新加载此页。",
      );
    }
    return;
  }
  const name = path.replace(/^\/(?:app\/)?/, "");
  const type = mime[extname(name)];
  if (
    !type ||
    !name
      .split("/")
      .every((part) => /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(part))
  ) {
    return fail(res, 404, "Not found");
  }
  const file = join(build, name);
  try {
    const info = await stat(file);
    if (!info.isFile()) return fail(res, 404, "Not found");
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": info.size,
      "Cache-Control": "no-cache",
    });
    pipeline(createReadStream(file), res, () => {});
  } catch {
    fail(res, 404, "Not found");
  }
});
server.listen(port, host);
