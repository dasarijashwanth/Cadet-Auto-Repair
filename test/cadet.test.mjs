import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { SERVICES, REVIEWS, SPECIALS, MAKES, SYMPTOMS } from "../data/services.js";

const estSrc = readFileSync(new URL("../estimator.js", import.meta.url), "utf8");
const win = { matchMedia: () => ({ matches: true }), document: { addEventListener() {}, dispatchEvent() {} } };
win.window = win;
vm.runInNewContext(estSrc, { window: win, matchMedia: win.matchMedia, document: win.document, Intl, Math, console });
const { CALCS } = win.CadetEstimator;

function runEst(id, overrides = {}) {
  const c = CALCS.find((x) => x.id === id);
  const v = {};
  for (const f of c.inputs()) v[f.k] = f.v;
  Object.assign(v, overrides);
  return c.compute(v);
}

test("service catalog has 12 complete services, symptoms, specials and reviews", () => {
  assert.equal(SERVICES.length, 12);
  assert.equal(new Set(SERVICES.map((s) => s.id)).size, 12);
  for (const s of SERVICES) {
    assert.ok(s.name && s.category && s.priceFrom > 0 && s.priceTo >= s.priceFrom);
    assert.ok(s.tiers.length >= 2 && s.highlights.length >= 3 && s.checklist.length >= 3);
  }
  assert.ok(REVIEWS.length >= 5);
  assert.ok(SPECIALS.length >= 4);
  assert.ok(MAKES.length >= 4);
  assert.ok(SYMPTOMS.length >= 6);
});

test("all 10 interactive estimators compute cleanly", () => {
  assert.equal(CALCS.length, 10);
  assert.equal(new Set(CALCS.map((c) => c.id)).size, 10);
  for (const c of CALCS) {
    const r = runEst(c.id);
    assert.ok(r.stats.length >= 3, c.id);
  }
  const oil2 = runEst("oil", { cls: "sedan", oil: "syn", filters: "no", cars: 2 });
  assert.equal(Math.round(oil2.stats[0].v), 160); // 89 * 2 * 0.90 = 160.2

  const diag = runEst("diag", { type: "obd", repair: "yes", est: 280 });
  assert.equal(diag.stats[0].v, 0); // 100% diagnostic fee credited
});
