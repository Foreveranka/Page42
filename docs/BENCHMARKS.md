# Page42 performance

Apple M2, macOS, Node 25.6.0. Run `npm run bench`. One warmup, five timed samples, medians in milliseconds. Each size uses the same precomputed 1,535-payment reference. No API requests. RSS is peak process memory, including runtime and input.

|Workload|Rows|Parse ms|Verify ms|Serialize ms|Peak MiB|Issues|
|---|---:|---:|---:|---:|---:|---:|
|real|1535|11.907|10.224|0.002|181.7|0|
|truncated|100|0.838|11.176|2.18|197.2|2408|
|truncated|1000|7.404|10.284|0.897|192.1|912|
|synthetic extras|5000|39.72|17.963|4.145|281.7|3465|
|synthetic extras|10000|69.681|22.819|8.333|332.3|8465|
|synthetic extras|50000|345.677|98.872|42.496|643|48465|
|synthetic extras|100000|744.772|221.517|98.315|1115.8|98465|

The largest report occupies 66,228,238 bytes. Issue details and JSON serialization dominate memory. This measures discrepancy handling. It cannot predict matching 100,000 genuine payments or live indexing throughput.

## Browser

One local Chrome run via `node scripts/browser-load.mjs` with preview running. Wall time includes UI updates. The first interval ends when the import dialog closes. The second ends when a result appears. Browser payloads are generated separately from the Node inputs.

|Rows|Bytes|Import ms|Verification ms|
|---|---:|---:|---:|
|100|30665|31|56|
|1000|312452|57|61|
|1535|478714|58|62|
|5000|1560626|97|57|
|10000|3119523|189|103|
|50000|15593731|952|341|

## Retaining fewer details

With PAGE42_CAP=100 and 100,000 synthetic input rows the verifier counted 98,465 discrepancies and retained at most 100 details. Peak process RSS was 517.7 MiB and serialized output occupied 66,558 bytes. Verification took 316.17 ms. The cap reduced report size and peak memory in this run. It did not improve verification time. This opt-in SDK setting does not raise file limits.
