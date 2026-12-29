import { normalizeBrowserTestFailure } from './support/browserFailure.js';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { applyGrow, freshGrow, growView, type GrowEvent } from '../src/authoring/growState.ts';
import { startUi } from '../src/authoring/ui.ts';
import { servers, temp, growPage, folded, recorded, grownBushy, leadersByCounts, ramify, hung, tip, timing, looks, cuts, branches, withMax, treePage, paintState, settled, stems, recordedGrow, ends } from './support/growPage.ts';

describe('Grow page: branches and growth', () => {
  it('keeps animation timing valid when rebuilt wood starts after a remembered cushion end', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const width of [1440, 390]) {
        const page = await growPage(browser, server.url, folded('plotline-seats.jsonl'), width, width < 500);
        const result = await page.evaluate(() => {
          const w = (0, eval)('({ gw, gbNow, gbBuild })'), now = w.gbNow();
          const ends = w.gw.seen.gt, keys = Object.keys(ends).filter((key) => key.startsWith('cue:'));
          // A busy rebuild can move supporting wood later than a retained end.
          // Keep both ahead of now so Chromium must construct the animation.
          for (const key of keys) ends[key] = now + 10_000;
          for (const wood of Object.values(w.gw.seen.gw) as any[]) wood.t0 = now + 20_000;
          const old = w.gw.B, next = w.gbBuild(w.gw.M, old.width, old.key, false);
          old.svg.replaceWith(next.svg);
          const cushions = (Object.values(next.pad) as any[]).flatMap((pad) => pad.cS);
          return {
            retained: keys.length, unchanged: keys.every((key) => ends[key] === now + 10_000),
            minimum: Math.min(...cushions.map((c) => c.e - c.s)),
            completedAtWood: cushions.filter((c) => c.s > now + 10_000 && c.e === c.s).length,
          };
        });
        expect(result.retained, width + 'px retained cushion clocks').toBeGreaterThan(0);
        expect(result.unchanged, width + 'px must not restart retained end clocks').toBe(true);
        expect(result.minimum, width + 'px animation duration').toBeGreaterThanOrEqual(0);
        expect(result.completedAtWood, width + 'px already-grown cushion waits for its wood').toBeGreaterThan(0);
        await page.close();
      }
    } catch (error) {
      throw normalizeBrowserTestFailure(error);
    } finally { await browser.close(); }
  }, 60000);

  it('keeps every name\u2019s leader two pixels or more off the box of every count, its own knot\u2019s too, in each tree the plotline grow paints as it drafts and on the recorded trees', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      const bad: unknown[] = []; let met = 0;
      const look = async (page: import('playwright').Page, at: string) => {
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const r = await page.evaluate(leadersByCounts);
        if (r.counts && r.near.length) met++;
        for (const [name, d] of r.near) if (d < 2) bad.push(at + ': ' + name + ' ' + d + 'px');
      };
      // the plotline grow as it comes in, each tree it paints on the way, at a desk and on a phone
      for (const width of [1440, 390]) {
        const page = await browser.newPage({ viewport: { width, height: 1000 }, hasTouch: width < 500, isMobile: width < 500 });
        await page.goto(server.url);
        await page.getByRole('button', { name: 'Discover', exact: true }).first().click();
        await page.getByTestId('grow').waitFor();
        await page.evaluate(() => { (0, eval)('gw').tree = 'grove'; });
        const s = freshGrow();
        for (const line of readFileSync(join(import.meta.dirname, 'fixtures', 'grow-logs', 'plotline-seats.jsonl'), 'utf8').split('\n')) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as GrowEvent; applyGrow(s, ev);
          if (!['unit.found', 'trunk.grown', 'journey.found', 'scenario.drafted', 'layer.needed', 'flows.checked', 'mode.asked', 'mode.chosen', 'scenario.passed', 'scenario.failed'].includes(ev.kind)) continue;
          await paintState(page, s);
          if (await page.locator('[data-testid="grow"] svg.gb[role=group]').count()) await look(page, 'plotline ' + width + 'px after ' + ev.seq + ' ' + ev.kind);
        }
        await page.close();
        // and each recorded tree in Max
        for (const [name, label] of recorded) {
          const mx = { ...folded(name), asked: false, modeBy: 'you' as const, mode: 'max' as const };
          const pg = await growPage(browser, server.url, mx, width, width < 500);
          await look(pg, label + ' Max ' + width + 'px');
          await pg.close();
        }
      }
      expect(bad).toEqual([]);
      expect(met).toBeGreaterThan(4);
    } catch (error) {
      throw normalizeBrowserTestFailure(error);
    } finally { await browser.close(); }
  }, 180000);

  it('grows each branch about four tenths of its trunk, holding that girth a caliper and a half past its collar, filleted into it, onto ramified wood: a raised crest on a riser forked just under it, two or more forked twigs under every cushion, showing below its underside as short forks, never stilts', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    let risers = 0;
    try {
      for (const [file, name] of recorded) {
        const page = await growPage(browser, server.url, folded(file), 1440);
        await page.waitForTimeout(2500);
        const r = await page.evaluate(ramify);
        // a branch leaves at about four tenths of the trunk's girth there, as drawn: never under .36 or over .45 of it
        expect(r.branches.length, name).toBeGreaterThan(0);
        for (const q of r.branches) { expect(q, name + ' branch/trunk').toBeGreaterThanOrEqual(.36); expect(q, name + ' branch/trunk').toBeLessThanOrEqual(.45); }
        // and tapers to about .15 of it in its pad
        for (const q of r.ends) { expect(q, name + ' branch end/trunk').toBeGreaterThanOrEqual(.12); expect(q, name + ' branch end/trunk').toBeLessThanOrEqual(.18); }
        // holding its collar's girth for a caliper and a half of its own past the trunk's side before it tapers
        for (const q of r.holds) expect(q, name + ' branch girth held past its collar').toBeGreaterThanOrEqual(.97);
        // and a refusals' branch on out under its pad to where its first twigs fork from it: never a wire beside its trunk
        expect(r.forks.length, name).toBeGreaterThan(0);
        for (const q of r.forks) { expect(q.n, name + ' ' + q.id).toBeGreaterThan(2); expect(q.min, name + ' ' + q.id + ' girth held out to its first fork').toBeGreaterThanOrEqual(.97); }
        // a tree is no taller than its rules ask: where its crest stands raised on a riser, the room that takes at the top comes
        // out of the bare trunk under its lowest branch, so either the trunk is twelve and a half girths tall and no more, or its
        // lowest branch is down to three and a half girths (or a fifth of the tree's height) above the soil (where that bare
        // trunk carries no more than one part: the parts every journey shares keep the room their knots need there)
        for (const t of r.tall) if (t.crest && t.under <= 1) expect(t.Ht <= 12.5 * t.D + 1 || t.low <= Math.max(3.5 * t.D, .2 * t.Ht) + 1, name + ' tree taller than it needs ' + JSON.stringify(t)).toBe(true);
        expect(r.tall.some((t) => t.crest), name + ' a raised crest').toBe(true);
        if (name === 'plotline') expect(r.tall.some((t) => t.crest && t.under <= 1), name + ' a raised crest over a bare lower trunk').toBe(true);
        // the crown's crest keeps its weight at the apex: a rim half again as heavy as any other cushion's, and darker than any
        expect(r.crest.length, name).toBeGreaterThan(0);
        for (const c of r.crest) { expect(c.sw, name + ' crest rim').toBeGreaterThanOrEqual(1.5); for (const o of c.others) expect(c.sw, name + ' crest rim against another cushion\'s').toBeGreaterThanOrEqual(1.5 * o); for (const l of c.lums) expect(c.lum, name + ' crest rim not darker').toBeLessThan(l); }
        // a raised crest stands on a riser that forks just under it, two limbs or more off it no more than ten pixels under the
        // crest, never stilts rising from low on it
        for (const q of r.risers) expect(q.forks, name + ' forks off the riser under ' + q.id).toBeGreaterThanOrEqual(2);
        risers += r.risers.length;
        // each limb's two fillets are round its collar with a radius of about 1.2 of its base girth, on the parent and on itself
        // (read back off the drawn outline, so to within an eighth where the parent bends)
        expect(r.fillets.length, name).toBeGreaterThan(1);
        for (const f of r.fillets) {
          expect(f.along.length, name + ' ' + f.id).toBe(4);
          for (const v of f.along) { expect(v, name + ' fillet ' + f.id).toBeGreaterThanOrEqual(1.05); expect(v, name + ' fillet ' + f.id).toBeLessThanOrEqual(1.35); }
        }
        // under every cushion at least two twigs show, four to eight pixels below its lowest edge, clear of every cushion, and
        // two of them at least are forks it is lifted on, never only the twigs of its own leaves
        expect(r.cushions.length, name).toBeGreaterThan(2);
        for (const c of r.cushions) expect(c.n, name + ' twigs under ' + c.pid + ' cushion ' + c.k).toBeGreaterThanOrEqual(2);
        for (const c of r.cushions) expect(c.forks, name + ' forks under ' + c.pid + ' cushion ' + c.k).toBeGreaterThanOrEqual(2);
        // and no twig a cushion is lifted on shows more than twelve pixels of itself below it: a short fork, never a stilt
        expect(r.stilts.length, name).toBeGreaterThan(2);
        for (const q of r.stilts) expect(q.len, name + ' twig at ' + q.at + ' shows').toBeLessThanOrEqual(12);
        await page.close();
      }
    } finally { await browser.close(); }
    // (a recorded tree has a raised crest, so the riser is tested)
    expect(risers).toBeGreaterThan(0);
  }, 60000);

  it('ends the leader in a round tip a third of its foot or less, a true half circle, running on into its crown with no hook, and grows it out, a sapling slowly, from a round shoot tip no wider than a third of its foot, its front a round tip that tapers along the curve to the wood’s whole girth a caliper behind it, never a sawn-off stub', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    // a sapling: the plotline grow before its first journey is found; and the tree it grows into
    const sap = freshGrow();
    for (const line of readFileSync(join(import.meta.dirname, 'fixtures', 'grow-logs', 'plotline-seats.jsonl'), 'utf8').split('\n')) { if (!line.trim()) continue; const ev = JSON.parse(line) as GrowEvent; if (ev.kind === 'journey.found') break; applyGrow(sap, ev); }
    const tree = { ...folded('plotline-seats.jsonl'), asked: true, modeBy: null, mode: 'min' as const };
    try {
      for (const [s, name, width] of [[sap, 'sapling', 1440], [tree, 'tree', 1440], [tree, 'tree', 390]] as const) {
        const at = name + ' ' + width;
        const page = await browser.newPage({ viewport: { width, height: 1000 } });
        await page.goto(server.url);
        await page.getByRole('button', { name: 'Discover', exact: true }).first().click();
        await page.getByTestId('grow').waitFor();
        const o = await page.evaluate(tip, { s, v: growView(s as never) });
        if (name === 'sapling') expect(o.apex, at + ' its tip against its foot').toBeLessThanOrEqual(0.35);
        // the leader runs on into its crown about the way it was going, never turning more than ten degrees: no hook at its top
        expect(o.kink, at + ' the leader turns at its top').toBeLessThanOrEqual(10.5);
        // a sapling grows slowly enough to be seen growing
        if (name === 'sapling') expect(o.ms, at + ' its trunk grows over').toBeGreaterThanOrEqual(2000);
        // the end is a half circle round the end of the spine, never a flat or slanted cut, nor a ring of facets: a true arc,
        // to within a hundredth of its radius, or the tenth of a pixel the outline is written to on a thin sapling's tip
        const tol = Math.max(0.01, 0.075 / o.r);
        expect(o.cap.length, at).toBeGreaterThan(8);
        expect(Math.min(...o.cap), at + ' its end inside a half circle').toBeGreaterThanOrEqual(1 - tol);
        expect(Math.max(...o.cap), at + ' its end outside a half circle').toBeLessThanOrEqual(1 + tol);
        expect(o.bow, at + ' its end bows out of a straight cut').toBeGreaterThan(0.5);
        // growing: for its first sixth the growing end is a shoot's tip, no wider than a third of the foot (or the leader's own
        // end), never the girth of the wood below pushed up as a stub
        expect(o.heads.length, at).toBe(3);
        for (const hd of o.heads) expect(hd.w, at + ' its growing end at ' + hd.f).toBeLessThanOrEqual(hd.most + 2.5);
        // and at a quarter, a half and three quarters of the way the front still tapers: a quarter of a caliper behind it the
        // wood shows no more than two fifths as wide as one caliper behind it, where it shows its whole girth; and it is
        // centred on the spine, so the front follows the curve
        expect(o.fronts.length, at).toBe(3);
        for (const fr of o.fronts) {
          expect(fr.ratio, at + ' at ' + fr.f + ' a quarter caliper behind the front, of one caliper behind').toBeLessThanOrEqual(0.4);
          expect(fr.girth, at + ' at ' + fr.f + ' one caliper back').toBeGreaterThanOrEqual(0.85);
          expect(fr.off, at + ' at ' + fr.f + ' off the spine').toBeLessThanOrEqual(0.2);
        }
        await page.close();
      }
    } finally { await browser.close(); }
  }, 60000);

  it('hangs each failure from a twig that shows: run out under its cushion to it, its stem leaving that twig\'s underside, none of it past the cushion\'s ends, and never on the cushion\'s rim with its twig hidden', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [file, name] of recorded) for (const width of [1440, 768, 390]) {
        const page = await growPage(browser, server.url, folded(file), width);
        await page.waitForTimeout(2500);
        const h = await page.evaluate(hung, width >= 720);
        expect(h.n, name + ' ' + width).toBeGreaterThan(0);
        expect(h.n - h.rim, name + ' ' + width + ' hanging beneath').toBeGreaterThan(0);
        expect(h.bad, name + ' ' + width).toEqual([]);
        // the twig it hangs from is short: no more than two leaves long beside a desktop or tablet tree, never a wire
        if (width >= 720) for (const r of h.runs) expect(r, name + ' ' + width + ' hanging twig, in leaves').toBeLessThanOrEqual(2);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 120000);

  it('grows nothing ahead of its wood, fills each fork before its limb shows past its parent, and cuts what grew at the ask as it cuts what grew in a chosen mode: snipped at its collar, falling with its stalk and twig, each cut healed; only a preview’s ghosts go with no mark', async () => {
    const { dir, state } = await grownBushy();
    withMax(state);
    // asked, not yet chosen: the tree grows everything drafted, then Min is pointed at and picked; what grew is really cut
    const asked = { ...state, asked: true, modeBy: null, mode: 'min' as const }, chosen = { ...asked, asked: false, modeBy: 'you' as const };
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [width, scheme] of [[1440, 'light'], [390, 'dark']] as const) {
        const page = await treePage(browser, server.url, asked, { width, scheme });
        // a look compared before and after the cut is the look itself, not a colour part way through a transition
        await page.addStyleTag({ content: '.gw-svg.gb, .gw-svg.gb * { transition: none !important; }' });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const t = await page.evaluate(timing);
        expect(t.bad, width + 'px').toEqual([]);
        for (const k of ['wood', 'leaves', 'cush', 'labels', 'shoots', 'grafts', 'forks'] as const) expect(t[k], width + 'px ' + k).toBeGreaterThan(0);
        // once it has grown, pointing at Min greys what it would cut; picking it snips them at their collars, and they fall
        // from that grey, the cuts healing with calluses in the bark's tones
        await settled(page);
        const before = await page.evaluate(() => { const w = (0, eval)('({ gw, gbPaint })'); w.gw.preview = 'min'; w.gbPaint(); return null; }).then(() => page.evaluate(looks));
        const c = await page.evaluate(() => {
          const w = (0, eval)('({ gw, gbPaint })'), old = new Set(document.getAnimations());
          w.gw.picking = 'min'; w.gw.preview = null; w.gbPaint();
          (window as any).__cut = document.getAnimations().filter((a) => !old.has(a));
          return null;
        }).then(() => page.evaluate(cuts, true));
        expect(c.bad, width + 'px').toEqual([]);
        expect(c.shoots, width + 'px').toBeGreaterThan(1);
        expect(c.leaves, width + 'px').toBeGreaterThan(1);
        expect(c.calluses, width + 'px').toBeGreaterThan(0);
        const after = await page.evaluate(looks);
        const changed = Object.keys(after).filter((k) => k in before && before[k] !== after[k]).map((k) => [k, before[k], after[k]]);
        expect(changed, width + 'px').toEqual([]);
        expect(Object.keys(after).filter((k) => k in before).length, width + 'px').toBeGreaterThan(10);
        // a quarter of a second into the cut, each leaf's stalk and twig are going with it: none is left on the cushion
        const st = await page.evaluate(stems, 250);
        expect(st.bad, width + 'px').toEqual([]);
        expect(st.n, width + 'px').toBeGreaterThan(1);
        expect(st.held, width + 'px').toBeGreaterThan(st.n);
        // then each branch Min keeps nothing of is cut flush and drops away, and the Minimum tree at rest keeps its calluses
        await settled(page);
        const b = await page.evaluate(branches, { real: true, moving: true });
        expect(b.bad, width + 'px').toEqual([]);
        expect(b.cut, width + 'px').toBeGreaterThan(0);
        const marks = await page.evaluate(() => (0, eval)('gw').B.svg.querySelectorAll('.heal.on').length);
        expect(marks, width + 'px').toBeGreaterThan(0);
        // once Min is chosen, pointing at Max ghosts what it would grow; leaving it, the ghosts just go: nothing falls, and no
        // mark is added to those the cut left
        await page.evaluate(() => { (0, eval)('gw').picking = null; });
        await paintState(page, chosen);
        await page.evaluate(() => { const w = (0, eval)('({ gw, gbPaint })'); (window as any).__had = Array.from(w.gw.B.svg.querySelectorAll('.heal.on')); w.gw.preview = 'max'; w.gbPaint(); });
        expect(await page.evaluate(() => (0, eval)('gw').B.svg.querySelectorAll('.gb-lf.pv-add, .budg.pv-add, .gb-gr.pv-add').length), width + 'px').toBeGreaterThan(0);
        const g = await page.evaluate(() => { const w = (0, eval)('({ gw, gbPaint })'); w.gw.preview = null; w.gbPaint(); return null; }).then(() => page.evaluate(cuts, false));
        expect(g.bad, width + 'px').toEqual([]);
        expect(g.calluses, width + 'px').toBe(0);
        expect(await page.evaluate(() => (0, eval)('gw').B.svg.querySelectorAll('.heal.on').length), width + 'px').toBe(marks);
        await page.evaluate(() => { delete (window as any).__had; });
        await page.close();
      }
      // with reduced motion nothing grows or goes: the tree is there at once, and what is cut is just gone, healed at once
      const page = await treePage(browser, server.url, asked, { width: 1440, reduce: true });
      const moving = () => { const B = (0, eval)('gw').B, log: Map<Element, Animation[]> = (window as any).__an; return document.getAnimations().filter((a) => { const e = a.effect as KeyframeEffect | null; return !!e?.target && B.svg.contains(e.target) && a.playState !== 'finished'; }).map((a) => (a.effect as KeyframeEffect).target!.getAttribute('class')).concat([...log.keys()].filter((e) => B.svg.contains(e)).map((e) => 'animated ' + e.getAttribute('class'))); };
      expect(await page.evaluate(moving)).toEqual([]);
      await page.evaluate(() => { const w = (0, eval)('({ gw, gbPaint })'); w.gw.preview = 'min'; w.gbPaint(); w.gw.picking = 'min'; w.gw.preview = null; w.gbPaint(); });
      expect(await page.evaluate(moving)).toEqual([]);
      const rest = await page.evaluate(() => {
        const B = (0, eval)('gw').B, gs = [...(new Set(Object.values(B.shoots ?? {})) as Set<any>)];
        return { cut: B.svg.querySelectorAll('.gb-lf.cut').length, marks: B.svg.querySelectorAll('.heal.on').length, shown: gs.filter((g) => g.g.style.display !== 'none').length, shoots: gs.length };
      });
      expect(rest.cut).toBe(0);
      expect(rest.marks).toBeGreaterThan(0);
      expect(rest.shown).toBe(0);
      expect(rest.shoots).toBeGreaterThan(1);
      expect((await page.evaluate(branches, { real: true, moving: false })).bad).toEqual([]);
      await page.close();
    } finally { await browser.close(); }
  }, 150000);

  it('says a pad’s final words in the same paint a mode is picked: what it keeps and cuts only while a mode is pointed at before a choice, never with what was pruned', async () => {
    const { dir, state } = await grownBushy();
    withMax(state);
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    // each pad's state line, both its lines as one
    const words = () => { const B = (0, eval)('gw').B; return Object.fromEntries(Object.keys(B.lbl).filter((id) => !B.lbl[id].badge).map((id) => [id, [B.lbl[id].t2.textContent, B.lbl[id].t3.textContent].filter(Boolean).join(' · ')])) as Record<string, string>; };
    try {
      for (const s of [state, recordedGrow('plotline-seats.jsonl')]) {
        // asked, so nothing has run yet
        const asked = { ...s, asked: true, modeBy: null, mode: 'min' as const, run: {} };
        const page = await treePage(browser, server.url, asked, { width: 1440 });
        await settled(page);
        const pointed = await page.evaluate((f) => { const w = (0, eval)('({ gw, gbPaint })'); w.gw.preview = 'min'; w.gbPaint(); return (0, eval)('(' + f + ')')(); }, words.toString()) as Record<string, string>;
        expect(Object.values(pointed).some((t) => /keeps \d+/.test(t)), JSON.stringify(pointed)).toBe(true);
        const first = await page.evaluate((f) => { const w = (0, eval)('({ gw, gbPaint })'); w.gw.picking = 'min'; w.gw.preview = null; w.gbPaint(); return (0, eval)('(' + f + ')')(); }, words.toString()) as Record<string, string>;
        expect(Object.values(first).some((t) => /pruned/.test(t)), JSON.stringify(first)).toBe(true);
        for (const t of Object.values(first)) expect(/keeps|cuts/.test(t) && /pruned/.test(t), t).toBe(false);
        await settled(page);
        expect(await page.evaluate((f) => (0, eval)('(' + f + ')')(), words.toString())).toEqual(first);
        // and the choice, once it is recorded, says the same
        const chosen = { ...asked, asked: false, modeBy: 'you' as const };
        await page.evaluate(() => { (0, eval)('gw').picking = null; });
        await paintState(page, chosen);
        expect(await page.evaluate((f) => (0, eval)('(' + f + ')')(), words.toString())).toEqual(first);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 90000);
});
