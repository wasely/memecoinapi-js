# memecoinapi

**Official JavaScript client for [memecoinapi](https://memecoinapi.com)**, the memecoin API for pump.fun and 80 chains:
new launches, bonding-curve progress, holders, bubble maps, safety scores, prices, charts and a live WebSocket stream.

- Website: **https://memecoinapi.com**
- API reference: https://memecoinapi.com/endpoints/
- Pricing: https://memecoinapi.com/pricing/
- MCP server for AI tools: https://memecoinapi.com/mcp/

![memecoinapi](media/1-home.png)

No dependencies, one file, works anywhere `fetch` does (Node 18+, Bun, Deno, browsers, Workers).
`index.js` is generated from memecoinapi's own endpoint list, so it has exactly the endpoints the API has.

## Get a key

Pick a plan on [memecoinapi.com/pricing](https://memecoinapi.com/pricing/), then copy your key from
[memecoinapi.com/keys](https://memecoinapi.com/keys/).

```js
import { MemecoinApi } from "./index.js";

const api = new MemecoinApi({ apiKey: process.env.MEMECOINAPI_KEY });
```

Every method takes one object of parameters and answers the same envelope:
`{ data, cost_usd, balance_usd, cached, request_id }`.

## Five examples

**1. What just launched**

```js
const { data } = await api.launches({ limit: 10 });
for (const c of data.launches) console.log(c.symbol, c.mint, `${c.progress_pct}% of the curve`, `$${c.market_cap_usd}`);
```

**2. Could I sell it if I bought it?**

```js
const { data } = await api.safety({ mint: "8o9YbJHdhhpJgyPoWDRZBqvJkKCiKZYuVkW6Qpccpump" });
console.log(data.score, data.verdict);                  // 0-100, and the plain facts behind it
```

**3. Price, and how far along the bonding curve**

```js
const mint = "8o9YbJHdhhpJgyPoWDRZBqvJkKCiKZYuVkW6Qpccpump";
const [price, curve] = await Promise.all([api.price({ mint }), api.curveProgress({ mint })]);
console.log(price.data.price_usd, curve.data);
```

**4. What is moving in the last hour**

```js
const { data, cached, stale_seconds } = await api.trending({ window: "1h", limit: 20 });
console.log(data.coins.map((c) => `${c.symbol} ${c.price_change_1h_pct}%`));
if (stale_seconds) console.log(`an upstream was throttling: this answer is ${stale_seconds} s old`);
```

**5. A buy as an unsigned transaction (we never hold keys)**

```js
const { data } = await api.swap({ mint, side: "buy", wallet: myWallet.publicKey.toBase58(), amount: 0.1 });
console.log(data.quote, data.simulation);               // simulated before you see it
// data.transaction is base64 and unsigned: have the wallet sign and send it.
```

## Errors

A refused call throws `MemecoinApiError` with `status`, a stable `code` you can branch on, and `requestId`.
A failed call is never charged, so the client retries `429` and `5xx` answers twice by itself.

```js
import { MemecoinApiError } from "memecoinapi";
try { await api.token({ mint }); } catch (e) {
  if (e instanceof MemecoinApiError && e.code === "not_found") console.log("nobody knows that mint yet");
  else if (e.code === "insufficient_quota") console.log("add credits");
  else if (e.retryable) console.log("an upstream source is having a moment:", e.code);   // upstream_rate_limited, upstream_timeout, upstream_error
  else throw e;
}
```

## Options

```js
new MemecoinApi({ apiKey, baseUrl: "https://api.memecoinapi.com", timeoutMs: 30_000, retries: 2, fetch });
await api.trending({ window: "5m" }, { signal, timeoutMs: 5_000, retries: 0 });   // per call
await api.request("memecoin.trending", { window: "5m" });                        // any endpoint by id
await api.health();                                                              // upstream status; free, no key
```

`ENDPOINTS` (and `endpoints.json`) list every method with its path, price and parameters.
The same list as an OpenAPI 3.1 document: `GET /openapi.json?category=memecoin`.

## Regenerating

```
node generate.mjs --base https://api.memecoinapi.com     # or a local gateway
npm test                                                 # calls a gateway on http://127.0.0.1:4806
```

## License

MIT. memecoinapi is read-only market data: nothing here places, routes or executes an order.
