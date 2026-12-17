import assert from "node:assert/strict";
import test from "node:test";

import { createServer } from "../server.mjs";

async function withServer(env, run) {
  const server = createServer({ env });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("GET / serves the dashboard", async () => {
  await withServer({}, async (base) => {
    const response = await fetch(`${base}/`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/html/);
    const body = await response.text();
    assert.match(body, /NetCircle/);
    assert.match(body, /gross payment flow/i);
  });
});

test("GET /api/fystack/status reports not_configured without credentials", async () => {
  await withServer({}, async (base) => {
    const response = await fetch(`${base}/api/fystack/status`);
    assert.equal(response.status, 200);
    const status = await response.json();
    assert.equal(status.status, "not_configured");
    assert.equal(status.configured, false);
    assert.ok(status.missing.includes("FYSTACK_API_KEY"));
  });
});

test("static assets are served and unknown paths 404", async () => {
  await withServer({}, async (base) => {
    assert.equal((await fetch(`${base}/app.js`)).status, 200);
    assert.equal((await fetch(`${base}/styles.css`)).status, 200);
    assert.equal((await fetch(`${base}/nope.txt`)).status, 404);
    assert.equal((await fetch(`${base}/api/unknown`)).status, 404);
  });
});

test("path traversal outside public/ is refused", async () => {
  await withServer({}, async (base) => {
    const response = await fetch(`${base}/..%2fserver.mjs`);
    assert.notEqual(response.status, 200);
    const body = await response.text();
    assert.ok(!body.includes("createFystackAdapter"));
  });
});
