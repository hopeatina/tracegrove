import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { grow } from '../src/authoring/grow.ts';
import { startUi } from '../src/authoring/ui.ts';
import { explain, servers, temp, grownBushy, looks, cuts, branches, withMax, treePage, paintState, settled, recordedGrow, ghosts, ends, pixels, recorder, inspect } from './support/growPage.ts';

describe('Grow page: modes and cuts', () => {
  it('heads each journey once: the branch of what it refuses hangs on its journey unnumbered, so the eyebrows number the journeys and no more', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const file of ['plotline-seats.jsonl', 'tracegrove-max.jsonl']) {
        const page = await treePage(browser, server.url, recordedGrow(file), { width: 1440, reduce: true });
        const h = await page.evaluate(() => {
          const w = (0, eval)('gw'), B = w.B, pads = Object.keys(B.lbl).filter((id) => !B.lbl[id].badge);
          return { js: w.M.J.length as number, eb: pads.map((id) => [B.lbl[id].eb.textContent as string, !!(B.pad[id] && B.pad[id].pol)] as const) };
        });
        const nums = h.eb.map(([t]) => t.match(/^JOURNEY (\d+)/)?.[1]).filter(Boolean);
        expect(nums.length, file + ' ' + JSON.stringify(h.eb)).toBe(h.js);
        expect([...new Set(nums)].sort(), file).toEqual(Array.from({ length: h.js }, (_, i) => String(i + 1)));
        // (the tree has a branch of its own for what a journey refuses, and its eyebrow says only that)
        const pol = h.eb.filter(([, p]) => p).map(([t]) => t);
        expect(pol.length, file).toBeGreaterThan(0);
        for (const t of pol) expect(t, file).toMatch(/^(WHAT IT REFUSES|HOW IT FAILS)$/);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 60000);

  it('cuts what grew in a chosen mode at its collar, lets it fall in the preview’s grey, and heals each cut with a callus in the bark’s tones beside its knot', async () => {
    const { dir, state } = await grownBushy();
    withMax(state);
    // Max chosen, and grown; then Min chosen after it: what Max grew and Min drops is a real cut
    const max = { ...state, asked: false, modeBy: 'you' as const, mode: 'max' as const }, min = { ...max, mode: 'min' as const };
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [width, scheme] of [[1440, 'light'], [390, 'dark']] as const) {
        const page = await treePage(browser, server.url, max, { width, scheme });
        await page.addStyleTag({ content: '.gw-svg.gb, .gw-svg.gb * { transition: none !important; }' });
        await settled(page);
        const before = await page.evaluate(() => { const w = (0, eval)('({ gw, gbPaint })'); w.gw.preview = 'min'; w.gbPaint(); return null; }).then(() => page.evaluate(looks));
        await page.evaluate(() => { (0, eval)('gw').preview = null; });
        const c = await paintState(page, min).then(() => page.evaluate(cuts, true));
        expect(c.bad, width + 'px').toEqual([]);
        expect(c.shoots, width + 'px').toBeGreaterThan(1);
        expect(c.leaves, width + 'px').toBeGreaterThan(1);
        expect(c.calluses, width + 'px').toBeGreaterThan(2);
        const after = await page.evaluate(looks);
        const changed = Object.keys(after).filter((k) => k in before && before[k] !== after[k]).map((k) => [k, before[k], after[k]]);
        expect(changed, width + 'px').toEqual([]);
        expect(Object.keys(after).filter((k) => k in before).length, width + 'px').toBeGreaterThan(10);
        // the branches it keeps nothing of are cut flush and drop away, a callus left on the trunk
        await settled(page);
        const b = await page.evaluate(branches, { real: true, moving: true });
        expect(b.bad, width + 'px').toEqual([]);
        expect(b.cut, width + 'px').toBeGreaterThan(0);
        // and the key names the mark the tree shows, drawn as it is: a callus on bark, never a pale disc
        await explain(page);
        const key = await page.evaluate(() => { const sw = document.querySelector('.gw-legend [aria-label="Pruned"] .gw-sw'); return sw ? { cal: !!sw.querySelector('.cal'), cres: !!sw.querySelector('.cres'), cf: !!sw.querySelector('.cf') } : null; });
        expect(key, width + 'px').toEqual({ cal: true, cres: true, cf: false });
        await page.close();
      }
      // with reduced motion the cuts are just gone, and healed at once
      const page = await treePage(browser, server.url, max, { width: 1440, reduce: true });
      await paintState(page, min);
      const rest = await page.evaluate(() => {
        const B = (0, eval)('gw').B, gs = [...(new Set(Object.values(B.shoots ?? {})) as Set<any>)].filter((g) => !(g.bid && B.pad[g.bid]?.pruned));
        return { shoots: gs.length, healed: gs.filter((g) => g.scar?.classList.contains('on')).length, leaves: B.svg.querySelectorAll('.scar.on').length, cut: B.svg.querySelectorAll('.gb-lf.cut').length };
      });
      expect(rest.cut).toBe(0);
      expect(rest.shoots).toBeGreaterThan(1);
      expect(rest.healed).toBe(rest.shoots);
      expect(rest.leaves).toBeGreaterThan(0);
      expect((await page.evaluate(branches, { real: true, moving: false })).bad).toEqual([]);
      await page.close();
    } finally { await browser.close(); }
  }, 120000);

  it('ghosts what a bigger mode would grow at half strength with a dashed outline, as many as its preview says, pinned or not', async () => {
    const { dir, state } = await grownBushy();
    withMax(state);
    // Minimum chosen straight away: nothing grew in a bigger mode, so nothing heals and the key shows no such mark
    const min = { ...state, asked: false, modeBy: 'you' as const, mode: 'min' as const };
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [width, scheme] of [[1440, 'light'], [390, 'dark']] as const) {
        const page = await treePage(browser, server.url, min, { width, scheme, reduce: true, height: 1400 });
        await explain(page);
        expect(await page.evaluate(() => ({ marks: (0, eval)('gw').B.svg.querySelectorAll('.heal.on').length, key: document.querySelectorAll('.gw-legend [aria-label="Pruned"] .gw-sw').length })), width + 'px').toEqual({ marks: 0, key: 0 });
        const point = async (m: string) => {
          await page.getByTestId('grow-mode-' + m).scrollIntoViewIfNeeded();
          const bb = (await page.getByTestId('grow-mode-' + m).boundingBox())!;
          await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 4 });
          await expect.poll(() => page.getByTestId('grow-mode-preview').innerText().catch(() => '')).toContain('as ghosts on the tree');
          return page.getByTestId('grow-mode-preview').innerText();
        };
        for (const pinned of [false, true]) {
          if (pinned) { await page.mouse.move(1, 1, { steps: 2 }); await page.locator('.gb-lf:not(.gone):not(.bud)').first().click({ force: true }); }
          for (const m of ['max', 'std']) {
            const text = await point(m), g = await page.evaluate(ghosts), n = (re: RegExp) => Number(text.match(re)?.[1] ?? 0);
            const at = width + 'px ' + m + (pinned ? ' pinned' : '');
            expect(g.bad, at).toEqual([]);
            expect(g.journeys + g.parts + g.flows, at).toBe(n(/: (\d+) more than/));
            if (m === 'max') {
              expect([g.journeys, g.parts, g.flows], at).toEqual([n(/(\d+) on the journeys/), n(/(\d+) part checks?/), n(/(\d+) existing flows?/)]);
              expect(g.parts * g.flows * g.journeys, at).toBeGreaterThan(0);
            } else expect([g.parts, g.flows], at).toEqual([0, 0]);
            await page.mouse.move(1, 1, { steps: 2 });
          }
        }
        await page.close();
      }
      // the plotline fold as the live page grows it: asked, grown, then Minimum picked, so what Min cut has fallen. With a leaf of
      // the second journey pinned, Max's ghosts all show, the crown's too, each at half strength and none under a leaf, as many
      // as its words say; and so do Standard's, with nothing pinned
      const pl = recordedGrow('plotline-seats.jsonl');
      const plAsked = { ...pl, asked: true, modeBy: null, mode: 'min' as const, run: {} }, plMin = { ...pl, asked: false, modeBy: 'you' as const, mode: 'min' as const };
      for (const [width, scheme] of [[1440, 'light'], [390, 'dark']] as const) {
        const page = await treePage(browser, server.url, plAsked, { width, scheme, height: 1400 });
        // a strength read is the look itself, not an opacity part way through a transition
        await page.addStyleTag({ content: '.gw-svg.gb, .gw-svg.gb * { transition: none !important; }' });
        await settled(page);
        await page.evaluate(() => { const w = (0, eval)('({ gw, gbPaint })'); w.gw.preview = 'min'; w.gbPaint(); w.gw.picking = 'min'; w.gw.preview = null; w.gbPaint(); });
        await settled(page);
        await page.evaluate(() => { (0, eval)('gw').picking = null; });
        await paintState(page, plMin);
        const point = async (m: string) => {
          await page.getByTestId('grow-mode-' + m).scrollIntoViewIfNeeded();
          const bb = (await page.getByTestId('grow-mode-' + m).boundingBox())!;
          await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 4 });
          await expect.poll(() => page.getByTestId('grow-mode-preview').innerText().catch(() => '')).toContain('as ghosts on the tree');
          return page.getByTestId('grow-mode-preview').innerText();
        };
        const j2 = await page.evaluate(() => { const w = (0, eval)('gw'); return Object.keys(w.B.leaf).find((id) => w.B.leaf[id].__j === w.order[1] && !w.B.leaf[id].classList.contains('gone')) ?? null; });
        expect(j2, width + 'px').not.toBeNull();
        await page.locator('.gb-lf[data-k="s:' + j2 + '"]').click({ force: true });
        expect(await page.evaluate(() => !!(0, eval)('gw').pinned), width + 'px').toBe(true);
        // (each ghost at the one strength it has whatever is pinned: the pin's dimming leaves the ghosts out)
        const was: Record<string, number> = {};
        for (const [m, pinned] of [['max', true], ['max', false], ['std', false]] as const) {
          if (!pinned) await page.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = null; w.growPaint(); });
          const text = await point(m), g = await page.evaluate(ghosts), n = (re: RegExp) => Number(text.match(re)?.[1] ?? 0);
          if (m === 'max' && pinned) Object.assign(was, g.str);
          else if (m === 'max') expect(g.str, 'plotline ' + width + 'px max, pinned then not').toEqual(was);
          const at = 'plotline ' + width + 'px ' + m + (pinned ? ' pinned' : '');
          expect(g.bad, at).toEqual([]);
          expect(g.journeys + g.parts + g.flows, at).toBe(n(/: (\d+) more than/));
          expect(g.crown, at).toBeGreaterThan(0);
          if (m === 'max') {
            expect(n(/: (\d+) more than/), at).toBe(20);
            expect([g.journeys, g.parts, g.flows], at).toEqual([n(/(\d+) on the journeys/), n(/(\d+) part checks?/), n(/(\d+) existing flows?/)]);
          } else {
            expect(n(/: (\d+) more than/), at).toBe(3);
            expect([g.parts, g.flows], at).toEqual([0, 0]);
          }
          await page.mouse.move(1, 1, { steps: 2 });
        }
        await page.close();
      }
    } finally { await browser.close(); }
  }, 150000);

  it('ends every branch inside its cushion, which hides the wood under it, in every mode and every preview', async () => {
    const { dir, state } = await grownBushy();
    withMax(state);
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      let seen = 0, forksOff = 0;
      for (const [width, scheme] of [[1440, 'light'], [390, 'dark']] as const) {
        for (const mode of ['max', 'min'] as const) {
          const page = await treePage(browser, server.url, { ...state, asked: false, modeBy: 'you', mode }, { width, scheme, reduce: true, height: 2400 });
          for (const pv of [null, 'min', 'std', 'max']) {
            await page.evaluate((m) => { const w = (0, eval)('({ gw, gbPaint })'); w.gw.preview = m; w.gbPaint(); }, pv);
            const e = await page.evaluate(ends), at = width + 'px ' + mode + ' preview ' + pv;
            expect(e.bad, at).toEqual([]);
            expect(e.n, at).toBeGreaterThan(1);
            expect(e.forks, at).toBeGreaterThan(1);
            forksOff += e.off;
            // the cushion is opaque to its foot: along each branch, and each twig it lifts the cushion on, where it runs inside
            // its cushion, the page shows foliage, never the bark seen through it
            const spots = await page.evaluate(() => {
              const B = (0, eval)('gw').B, M = B.svg.getScreenCTM(), out: number[][] = [];
              const leaves = (Array.from(B.svg.querySelectorAll('.gb-lf, .gb-gr, .ptag, .lbl, text')) as Element[]).map((e) => e.getBoundingClientRect()).filter((r) => r.width);
              for (const pid in B.pad) {
                const P = B.pad[pid]; if (!P.rt.br || P.jg.classList.contains('pruned') || getComputedStyle(P.jg).display === 'none') continue;
                const tws = (Array.from(P.jg.querySelectorAll('path.tw')) as any[]).filter((t) => t.__pts && getComputedStyle(t).display !== 'none' && getComputedStyle(t).opacity !== '0').map((t) => t.__pts as number[][]);
                const along = [P.rt.br as number[][], ...tws].flatMap((br) => br.flatMap((a, i) => (i ? [0.25, 0.5, 0.75, 1].map((f) => [br[i - 1]![0]! + (a[0]! - br[i - 1]![0]!) * f, br[i - 1]![1]! + (a[1]! - br[i - 1]![1]!) * f]) : [a])));
                for (const p of along) {
                  if (![[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].every(([dx, dy]) => P.mk.isPointInFill(new DOMPoint(p[0]! + dx!, p[1]! + dy!)))) continue;
                  const x = M.a * p[0]! + M.c * p[1]! + M.e, y = M.b * p[0]! + M.d * p[1]! + M.f;
                  if (y > 0 && y < innerHeight && !leaves.some((r) => x > r.left - 3 && x < r.right + 3 && y > r.top - 3 && y < r.bottom + 3)) out.push([x, y]);
                }
              }
              return out;
            });
            seen += spots.length;
            const shot = (await page.screenshot()).toString('base64');
            const rgb = await pixels(browser, shot, spots);
            expect(rgb.map((c, i) => [spots[i], c] as const).filter(([, c]) => !(c[1]! > c[0]! + 4)), at).toEqual([]);
          }
          await page.close();
        }
      }
      expect(seen).toBeGreaterThan(40);
      expect(forksOff).toBeGreaterThan(0);
    } finally { await browser.close(); }
  }, 120000);

  it('grows causally in every frame the browser paints, across a rebuild as scenarios are drafted: nothing ahead of its wood, no hole or seam in it, never ungrowing', async () => {
    const { dir, state } = await grownBushy();
    withMax(state);
    // drafting brings scenarios in as it goes, and the tree is rebuilt each time: first drawn with the journeys' happy paths;
    // rebuilt with their guards and failures once it has grown, which raises a crest on a riser under leaves that had
    // opened; and again with the part checks and existing flows while that is still growing
    const all = { ...state, asked: false, modeBy: 'you' as const, mode: 'max' as const };
    const journeys = { ...all, scenarios: all.scenarios.filter((x) => x.journey) };
    const early = { ...all, scenarios: all.scenarios.filter((x) => x.journey && x.polarity === 'happy') };
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 1700 } });
      const cdp = await page.context().newCDPSession(page);
      await page.goto(server.url);
      await page.getByRole('button', { name: 'Discover', exact: true }).first().click();
      await page.getByTestId('grow').waitFor();
      await page.evaluate(() => { (0, eval)('gw').tree = 'grove'; });
      await page.evaluate(recorder);
      if (process.env.TG_THROTTLE) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.TG_THROTTLE) });
      const frames: { b64: string; t: number }[] = [];
      cdp.on('Page.screencastFrame', (f) => { frames.push({ b64: f.data, t: Number(f.metadata.timestamp) * 1000 }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
      const grown = (after: number) => page.waitForFunction((after) => { const B = (0, eval)('gw').B; return performance.now() > Math.max(0, ...B.grow.map((q: any) => q.t0 + q.ms)) + after; }, after, { timeout: 30000 });
      await paintState(page, early);
      await grown(1500);
      await paintState(page, journeys);
      await page.waitForTimeout(700);
      await paintState(page, all);
      await grown(400);
      await cdp.send('Page.stopScreencast');
      if (process.env.TG_THROTTLE) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      const rec = await page.evaluate(() => { const w = window as any; return { snaps: w.__snaps, frames: w.__frames as number[][], drop: w.__drop, err: w.__snapErr ?? null }; });
      expect(rec.err).toBeNull();
      // the wood revealed never goes down, rebuild or not
      expect(rec.drop).toEqual([]);
      expect(new Set(rec.snaps.map((s: { N: number }) => s.N)).size).toBeGreaterThan(2);
      const dec = await browser.newPage();
      const bad: unknown[] = []; let checked = 0;
      for (const [i, f] of frames.entries()) {
        const { c } = await dec.evaluate(inspect, { b64: f.b64, snap: null }) as { c: number };
        // the latest frame with that count, at or before the capture
        let fr: number[] | undefined; for (const q of rec.frames) if (q[0] === c && q[1]! <= f.t + 20) fr = q;
        if (!fr || fr[2]! < 0) continue;
        const v = await dec.evaluate(inspect, { b64: f.b64, snap: rec.snaps[fr[2]!], at: fr[3]! }) as { skip?: boolean; floating?: unknown[]; holes?: unknown[] };
        if (v.skip) continue;
        checked++;
        if (v.floating!.length || v.holes!.length) bad.push({ frame: i, N: rec.snaps[fr[2]!].N, floating: v.floating, holes: v.holes });
        // TG_GATE_FRAMES=<dir> keeps every frame checked, a bad one marked, to look at
        if (process.env.TG_GATE_FRAMES) writeFileSync(join(process.env.TG_GATE_FRAMES, 'f' + String(i).padStart(3, '0') + (v.floating!.length || v.holes!.length ? '-bad' : '') + '.jpg'), Buffer.from(f.b64, 'base64'));
      }
      expect(bad).toEqual([]);
      expect(checked).toBeGreaterThan(20);
    } finally { await browser.close(); }
  }, 180000);
});
