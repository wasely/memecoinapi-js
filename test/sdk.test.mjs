// The generated client against a running gateway (default http://127.0.0.1:4806; set MEMECOINAPI_BASE_URL and
// MEMECOINAPI_KEY for another). Skipped, not failed, when no gateway is listening there.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { MemecoinApi, MemecoinApiError, ENDPOINTS } from "../index.js";

const baseUrl = process.env.MEMECOINAPI_BASE_URL || "http://127.0.0.1:4806";
const tree = await fetch(`${baseUrl}/v1/categories`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json()).catch(() => null);
const skip = tree ? false : `no gateway at ${baseUrl}`;
const apiKey = skip ? "c2a_none" : process.env.MEMECOINAPI_KEY || (await MemecoinApi.createKey({ baseUrl })).key;
const api = new MemecoinApi({ apiKey, baseUrl });
const ENVELOPE = ["data", "cost_usd", "balance_usd", "cached", "request_id"];

test("one method per endpoint in the gateway's tree, nothing extra, nothing missing", { skip }, () => {
  const live = tree.categories.find((c) => c.id === "memecoin").groups.flatMap((g) => g.entries).filter((e) => !e.stream);
  const listed = JSON.parse(fs.readFileSync(new URL("../endpoints.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.keys(ENDPOINTS).sort(), live.map((e) => e.id).sort(), "run `node generate.mjs --base <gateway>`: the client is behind the tree");
  for (const e of listed) assert.equal(typeof api[e.method_name], "function", e.method_name);
  for (const e of live) assert.equal(ENDPOINTS[e.id].path, e.path);
});

test("pads(): a method with no parameters answers the envelope", { skip }, async () => {
  const r = await api.pads();
  for (const k of ENVELOPE) assert.ok(k in r, k);
  assert.ok(r.data.pads.length >= 2 && r.data.pads.some((p) => p.id === "pumpfun"));
});

test("launches({ limit }): a query parameter reaches the gateway", { skip }, async () => {
  const r = await api.launches({ limit: 3 });
  assert.equal(r.data.launches.length, 3);
  assert.match(r.data.launches[0].mint, /^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
});

test("curveProgress({ mint }): a path parameter, on a coin launched a moment ago", { skip }, async () => {
  const { data } = await api.launches({ limit: 5 });
  const r = await api.curveProgress({ mint: data.launches[0].mint });
  for (const k of ENVELOPE) assert.ok(k in r, k);
  assert.equal(typeof r.data, "object");
});

test("a refused call throws MemecoinApiError with the gateway's stable code, and is not retried", { skip }, async () => {
  await assert.rejects(() => api.price({ mint: "not-a-mint" }), (e) => e instanceof MemecoinApiError && e.status === 400 && typeof e.code === "string" && e.code.length > 0 && !e.retryable);
  await assert.rejects(() => api.request("memecoin.nope"), /no endpoint/);
  await assert.rejects(() => api.price({}), /needs "mint"/);
  await assert.rejects(() => new MemecoinApi({ apiKey: "c2a_wrong", baseUrl }).pads(), (e) => e.status === 401 && e.code === "invalid_api_key");
});

test("health(): upstream status, free and without a key", { skip }, async () => {
  const s = await api.health();
  for (const up of ["jupiter", "geckoterminal", "dexscreener", "rpc"]) assert.ok(s.upstreams[up].state, up);
});
