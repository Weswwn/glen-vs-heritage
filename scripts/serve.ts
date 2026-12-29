// Local preview server for dist/. The live site does not use this.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../dist/", import.meta.url));
const PORT = 4173;
const TYPES = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".jpg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
]);

createServer((req, res) => {
  void (async () => {
    try {
      // URL and normalize both collapse "..", so requests stay inside dist/.
      const path = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
      const file = join(ROOT, normalize(path.endsWith("/") ? `${path}index.html` : path));
      const body = await readFile(file);
      res.writeHead(200, {
        "content-type": TYPES.get(extname(file)) ?? "application/octet-stream",
        "cache-control": "no-store",
      });
      res.end(body);
    } catch {
      res.writeHead(404).end("Not found");
    }
  })();
}).listen(PORT, "127.0.0.1", () => {
  console.log(`http://localhost:${PORT}`);
});
