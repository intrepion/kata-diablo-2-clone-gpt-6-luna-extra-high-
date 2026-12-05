# Ashen Wilds extended authored coverage

From the repository root with Node 24:

```sh
npm ci --prefix coverage-tools --ignore-scripts
node .github/test-fixtures/ashen-wilds-extra/report.cjs
```

This opt-in report combines the existing locked harness and an additional
gameplay scenario in a temporary directory. It instruments all authored
game.ts and uses the existing DOM, Canvas and frame fixtures. It does not
measure displayed pixels or run automatically in the existing CI.
