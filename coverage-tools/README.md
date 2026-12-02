# Authored game coverage

From the repository root with Node.js 24:

```sh
npm ci --prefix coverage-tools --ignore-scripts
npm run --prefix coverage-tools report
```

The report covers the entire authored game runtime (`game.ts`), including lines and branches the tests do not reach. It excludes generated JavaScript and does not enforce a percentage threshold.

The tests execute the complete game script with deterministic input and timing, DOM and Canvas fixtures, and actual game event handlers. An instrumented-only fixture hook places actors and seeds inventory for reproducible scenarios; the shipped runtime is unchanged. This does not replace the existing real browser smoke test.
