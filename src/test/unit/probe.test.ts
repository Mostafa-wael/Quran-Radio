import * as assert from "assert";
import * as http from "http";
import { AddressInfo } from "net";
import { servesAudio, firstPlayable } from "../../probe";

describe("servesAudio", () => {
  let server: http.Server;
  let base = "";
  before((done) => {
    server = http.createServer((req, res) => {
      if (req.url === "/audio") {
        res.setHeader("Content-Type", "audio/mpeg");
        res.writeHead(206);
        res.end("x");
      } else if (req.url === "/empty") {
        // what cdn.islamic.network answers for its empty files
        res.setHeader("Content-Type", "application/xml");
        res.writeHead(416);
        res.end("<Error><Code>InvalidRange</Code></Error>");
      } else if (req.url === "/redirect") {
        res.setHeader("Location", "/audio");
        res.writeHead(302);
        res.end();
      } else if (req.url === "/html") {
        res.setHeader("Content-Type", "text/html");
        res.writeHead(200);
        res.end("<html></html>");
      }
      // "/hang" never answers
    });
    server.listen(0, "127.0.0.1", () => {
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      done();
    });
  });
  after(() => {
    server.closeAllConnections();
    server.close();
  });

  it("accepts audio", async () => assert.strictEqual(await servesAudio(`${base}/audio`), true));
  it("rejects an empty file (HTTP 416, like the broken CDN files)", async () => assert.strictEqual(await servesAudio(`${base}/empty`), false));
  it("accepts a redirect, since VLC follows it", async () => assert.strictEqual(await servesAudio(`${base}/redirect`), true));
  it("rejects content that isn't audio", async () => assert.strictEqual(await servesAudio(`${base}/html`), false));
  it("closes the connection after the headers instead of reading the body", async () => {
    let closedEarly = false;
    // a server that ignores Range and streams a big body
    const big = http.createServer((_req, res) => {
      res.setHeader("Content-Type", "audio/mpeg");
      res.writeHead(200);
      const timer = setInterval(() => res.write("x".repeat(1024)), 5);
      res.on("close", () => { clearInterval(timer); closedEarly = true; });
    });
    await new Promise<void>((r) => big.listen(0, "127.0.0.1", r));
    try {
      assert.strictEqual(await servesAudio(`http://127.0.0.1:${(big.address() as AddressInfo).port}/`), true);
      await new Promise((r) => setTimeout(r, 100));
      assert.ok(closedEarly, "server saw the connection close");
    } finally {
      big.closeAllConnections();
      big.close();
    }
  });
  it("gives up after the timeout", async () => assert.strictEqual(await servesAudio(`${base}/hang`, 200), false));
  it("rejects an unreachable host", async () => assert.strictEqual(await servesAudio("http://127.0.0.1:1/x"), false));
});

describe("firstPlayable", () => {
  const checker = (working: string[]) => {
    const asked: string[] = [];
    return { asked, check: async (url: string) => { asked.push(url); return working.includes(url); } };
  };

  it("keeps the main URL when it serves audio", async () => {
    const c = checker(["main"]);
    assert.strictEqual(await firstPlayable(["main", "fallback"], c.check), "main");
    assert.deepStrictEqual(c.asked, ["main"]);
  });
  it("switches to the fallback when the main URL doesn't serve audio", async () => {
    const c = checker(["fallback"]);
    assert.strictEqual(await firstPlayable(["main", "fallback"], c.check), "fallback");
  });
  it("returns undefined when no source serves audio, so the user gets an error", async () => {
    const c = checker([]);
    assert.strictEqual(await firstPlayable(["main", "fallback"], c.check), undefined);
    assert.deepStrictEqual(c.asked, ["main", "fallback"]);
    assert.strictEqual(await firstPlayable(["only"], checker([]).check), undefined);
  });
});
