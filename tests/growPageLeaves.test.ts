import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { applyGrow, freshGrow, growView, type GrowEvent } from '../src/authoring/growState.ts';
import { startUi } from '../src/authoring/ui.ts';
import { explain, servers, temp, grownWithFailure, growPage, folded, recorded, foliage, grownBushy, form, refusals, growth, graftBuds, hung, tip, treePage } from './support/growPage.ts';

describe('Grow page: leaves and cushions', () => {
  it('opens the failing or the headline journey under the tree with its path and scenarios, and lists a service’s checks under Roots in the Outline, never among the parts', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [file, name] of recorded) {
        const state = folded(file);
        const page = await growPage(browser, server.url, state, 1440);
        const card = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="grow-scenarios"] details.gb-jr')).map((d) => ({
          open: (d as HTMLDetailsElement).open, failed: d.classList.contains('failed'), path: !!d.querySelector('.gb-path'), rows: d.querySelectorAll('.gb-ols').length,
          mark: getComputedStyle(d.querySelector('summary')!, '::before').content,
        })));
        expect(card.length, name).toBe(2);
        const anyFail = card.some((c) => c.failed);
        card.forEach((c, i) => {
          expect(c.open, name + ' ' + i).toBe(anyFail ? c.failed : i === 0);
          expect(c.mark, name + ' ' + i).toContain(c.open ? '▾' : '▸');
          if (c.open) { expect(c.path, name + ' ' + i).toBe(true); expect(c.rows, name + ' ' + i).toBeGreaterThan(0); }
        });
        // "Listed under Journeys, below" opens a closed journey there
        const closed = card.findIndex((c) => !c.open);
        await page.evaluate((i) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = 'j:' + w.gw.order[i]; w.growPaint(); }, closed);
        await page.getByRole('button', { name: 'Listed under Journeys, below ↓' }).click();
        expect(await page.evaluate((i) => (document.querySelectorAll('[data-testid="grow-scenarios"] details.gb-jr')[i] as HTMLDetailsElement).open, closed), name).toBe(true);
        // the Outline: the leaf key right under the Journeys heading; a route greyed past its break; a root's checks under Roots
        await page.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = null; w.gw.tree = 'outline'; w.gw.open = { own: true, reg: true }; w.growPaint(); });
        const ol = await page.evaluate(() => {
          const o = document.querySelector('[data-testid="grow-outline"]')!, w = (0, eval)('({ gw })'), S = w.gw.state;
          const roots = S.units.filter((u: { root: boolean; label: string }) => u.root).map((u: { label: string }) => u.label);
          const head = Array.from(o.children).find((e) => /^Journeys/.test(e.textContent ?? ''));
          const parts: string[] = [], under: string[] = [];
          for (const x of Array.from(o.querySelectorAll('.gb-bpx'))) { let sub = ''; for (const e of Array.from(x.children)) { if (e.classList.contains('gb-sub')) sub = e.textContent ?? ''; else { const t = e.querySelector(':scope > summary .pn')?.textContent ?? ''; (sub === 'Roots' ? under : parts).push(t + ' | ' + (e.querySelector(':scope > summary .gw-facts')?.textContent ?? '')); } } }
          const un = Array.from(o.querySelectorAll('.gb-path .hop.un button')).map((b) => +getComputedStyle(b).opacity);
          return { next: head?.nextElementSibling?.className, roots, parts, under, un, reached: o.querySelectorAll('.gb-path .hop:not(.un)').length, rc: Array.from(o.querySelectorAll('.gb-olr .rc')).map((e) => e.textContent) };
        });
        expect(ol.next, name).toBe('gb-olkey');
        for (const r of ol.roots) expect(ol.parts.some((p) => p.startsWith(r + ' |')), name + ': ' + r).toBe(false);
        if (name === 'tracegrove') {
          expect(ol.under, name).toEqual([expect.stringMatching(/^Calls to GitHub \| 3 checks/)]);
          expect(ol.rc, name).toContain('Max checks 3 calls to GitHub');
        } else {
          expect(ol.un.length, name).toBeGreaterThan(0);
          for (const o of ol.un) expect(o, name).toBeLessThanOrEqual(.6);
          expect(ol.reached, name).toBeGreaterThan(0);
        }
        await page.close();
      }
    } finally { await browser.close(); }
  }, 90000);

  it('names a pad’s places on hover, the happy path, what it refuses and how it fails, each near its cushion and clear of every name, leaf and the wood', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [file, name] of recorded) {
        const page = await growPage(browser, server.url, folded(file), 1440);
        await page.waitForTimeout(2500);
        const seen = await page.evaluate(() => {
          const w = (0, eval)('({ gw, gbHover })'), B = w.gw.B, out: string[] = [], words: string[] = [];
          const meet = (p: DOMRect, q: DOMRect) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > .5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > .5;
          const svg = B.svg.getBoundingClientRect();
          for (const g of Array.from(B.svg.querySelectorAll('g.pad[data-k]')) as Element[]) {
            w.gbHover(g.getAttribute('data-k'), g);
            const ls = Array.from(B.svg.querySelectorAll('.padlbl')) as SVGTextElement[], rs = ls.map((t) => t.getBoundingClientRect());
            const names = Array.from(B.svg.querySelectorAll('.klbl.on, .kpip.on, .rlbl, .shtag, .lbl')).map((e) => (e as Element).getBoundingClientRect()).filter((r) => r.width);
            const blades = Array.from(B.svg.querySelectorAll('.gb-lf:not(.gone) .blade')).map((e) => (e as Element).getBoundingClientRect()).filter((r) => r.width);
            const cush = Object.values(B.pad).flatMap((P) => ((P as { cu?: Array<{ el?: Element }> }).cu || []).map((c) => c && c.el ? c.el.getBoundingClientRect() : null)).filter(Boolean) as DOMRect[];
            const own = ((B.pad[g.getAttribute('data-pad')!] as { cu?: Array<{ el?: Element }> }).cu || []).map((c) => c && c.el ? c.el.getBoundingClientRect() : null).filter(Boolean) as DOMRect[];
            ls.forEach((t, i) => {
              const r = rs[i]!; words.push(t.textContent ?? '');
              if (r.left < svg.left || r.right > svg.right || r.top < svg.top || r.bottom > svg.bottom) out.push(t.textContent + ': out of the drawing');
              rs.forEach((q, j) => { if (j > i && meet(r, q)) out.push(t.textContent + ' meets ' + ls[j]!.textContent); });
              if (names.some((q) => meet(r, q))) out.push(t.textContent + ' meets a name');
              if (blades.some((q) => meet(r, q))) out.push(t.textContent + ' meets a leaf');
              if (cush.some((q) => meet(r, q))) out.push(t.textContent + ' meets a cushion');
              const near = Math.min(...own.map((q) => Math.hypot(Math.max(q.left - r.right, 0, r.left - q.right), Math.max(q.top - r.bottom, 0, r.top - q.bottom))), ...blades.map((q) => Math.hypot(Math.max(q.left - r.right, 0, r.left - q.right), Math.max(q.top - r.bottom, 0, r.top - q.bottom))));
              if (near > 16) out.push(t.textContent + ' ' + Math.round(near) + ' px from its pad');
              for (const e of Array.from(B.svg.querySelectorAll('path.w, path.tw')) as SVGGeometryElement[]) {
                const mm = e.getScreenCTM()!.inverse();
                for (const [fx, fy] of [[0, .5], [.5, .5], [1, .5]]) { const p = new DOMPoint(r.left + r.width * fx!, r.top + r.height * fy!).matrixTransform(mm); if (e.isPointInFill(p)) { out.push(t.textContent + ' sits on the wood'); break; } }
              }
            });
            w.gbHover(null);
            if (B.svg.querySelectorAll('.padlbl').length) out.push('labels stay after the hover');
          }
          return { out, words };
        });
        expect(seen.out, name).toEqual([]);
        expect(seen.words, name).toEqual(expect.arrayContaining(['happy path', 'refuses', 'fails']));
        await page.close();
      }
    } finally { await browser.close(); }
  }, 90000);

  it('grows every leaf on a twig from the wood, inside its own opaque cushion, the tiers apart and each cushion sized by its leaves', async () => {
    const { dir, state } = await grownBushy();
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [width, scheme] of [[1440, 'light'], [390, 'dark']] as const) {
        const page = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme: scheme, reducedMotion: 'reduce' });
        await page.goto(server.url);
        await page.getByRole('button', { name: 'Discover', exact: true }).first().click();
        await page.getByTestId('grow').waitFor();
        await page.evaluate(({ s, v }) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.state = s; w.gw.view = v; w.gw.saved = Date.now(); w.growPaint(); }, { s: state, v: growView(state) });
        await page.getByTestId('grow-view-grove').click();
        await expect.poll(() => page.evaluate(() => Object.keys((0, eval)('gw').B?.pad ?? {}).length)).toBeGreaterThan(0);
        const f = await page.evaluate(foliage);
        expect(f.leaves, width + 'px').toBeGreaterThan(2);
        expect(f.bad, width + 'px').toEqual([]);
        // a cushion's area grows with how many leaves it holds, one k for every cushion on a pad, the crown's crest too; the pads
        // a scalene triangle: each as wide as its leaves ask, clamp(n x 1.6 leaves, 3.2, 12 leaves), times its tier (1 at the
        // lowest branch, .7 at the apex) and never narrower than holds them, no pad wider than the one below it, and the crown's
        // crest at most three quarters across the widest cushion below it
        for (const tree of new Set(f.cush.map((c) => c.tree))) {
          const cs = f.cush.filter((c) => c.tree === tree), per = (c: { a: number; h: number; n: number }) => (c.a * c.h) / (c.n + 0.5);
          for (const pid of new Set(cs.map((c) => c.pid))) {
            const pc = cs.filter((c) => c.pid === pid), base = Math.min(...pc.map(per));
            for (const c of pc) expect(per(c) / base, width + 'px ' + pid + ' ' + c.role + ' of ' + c.n).toBeLessThan(1.03);
            for (const a of pc) for (const b of pc) if (a.n < b.n) expect(a.a * a.h).toBeLessThan(b.a * b.h);
          }
          // and pads of one tier share one k too, each cushion's area per leaf over its pad's tier squared, a cushion with fewer
          // leaves the smaller across them as well (pads at different tiers are held to their tier's width, or wider where
          // that will not hold their leaves or the pad above them, so their k is not compared, only their widths, below)
          const tierOf = (pid: string) => f.pads.find((q) => q.pid === pid && q.tree === tree)!.tier, nk = (c: { a: number; h: number; n: number; pid: string }) => per(c) / tierOf(c.pid) ** 2;
          for (const a of cs) for (const b of cs) if (a.pid !== b.pid && Math.abs(tierOf(a.pid) - tierOf(b.pid)) < 0.005) {
            expect(nk(a) / nk(b), width + 'px ' + a.pid + ' ' + a.role + ' against ' + b.pid + ' ' + b.role + ', one tier').toBeLessThan(1.03);
            if (a.n < b.n) expect(a.a * a.h / tierOf(a.pid) ** 2, width + 'px ' + a.pid + ' ' + a.role + ' against ' + b.pid + ' ' + b.role + ', one tier').toBeLessThan(b.a * b.h / tierOf(b.pid) ** 2);
          }
          // and across the whole tree, as it always was, the crown's crest apart: a cushion with fewer leaves is the smaller
          // in area, whichever pads the two are on. Where the one with fewer leaves sits on the same tier as the other or a
          // higher, narrower one, the tiers only make that surer, so it holds for every such pair. Where it sits lower it holds
          // too, unless the pads' own rules are what hold its pad wider than its leaves ask: as wide as a pad above it that holds
          // more leaves (no pad wider than the one below it), its widest cushion as wide as a pad above's widest that holds more
          // leaves (beside a desktop tree no cushion wider than one below), or that cushion grown to the crown's crest's cap
          // (the crest at most three quarters across it)
          const padOf = (pid: string) => f.pads.find((q) => q.pid === pid && q.tree === tree)!;
          const plain = cs.filter((c) => !(c.crown && c.role === 'crest')), crest = cs.find((c) => c.crown && c.role === 'crest');
          const top = (pid: string) => cs.filter((c) => c.pid === pid).reduce((m, c) => (c.a > m.a ? c : m));
          const held = (pid: string) => {
            const p = padOf(pid), w = top(pid);
            return f.pads.some((q) => q.tree === tree && q.h > p.h && ((q.n > p.n && p.PW <= 1.01 * q.PW) || (top(q.pid).n > w.n && w.a <= 1.01 * top(q.pid).a)))
              || (!!crest && Math.abs((0.75 * w.a) / crest.a - 1) <= 0.01);
          };
          let across = 0;
          for (const a of plain) for (const b of plain) if (a.n < b.n && (tierOf(a.pid) <= tierOf(b.pid) + 0.005 || !held(a.pid))) {
            if (a.pid !== b.pid) across++;
            expect(a.a * a.h, width + 'px ' + a.pid + ' ' + a.role + ' of ' + a.n + ' against ' + b.pid + ' ' + b.role + ' of ' + b.n + ', across the tree').toBeLessThan(b.a * b.h);
          }
          if (new Set(plain.map((c) => c.pid)).size > 1) expect(across, width + 'px pairs of cushions on different pads compared').toBeGreaterThan(0);
          const pads = f.pads.filter((q) => q.tree === tree).sort((a, b) => a.h - b.h);
          for (let i = 1; i < pads.length; i++) expect(pads[i]!.PW, width + 'px ' + pads[i]!.pid + ' against the pad below it').toBeLessThanOrEqual(1.05 * pads[i - 1]!.PW);
          for (const q of pads) expect(q.PW, width + 'px ' + q.pid + ' as wide as its leaves ask at its tier').toBeGreaterThanOrEqual(Math.max(3.2 * q.L, Math.min(12 * q.L, q.n * 1.6 * q.L)) * q.tier - 0.01);
          const brMax = Math.max(0, ...cs.filter((c) => !c.crown).map((c) => c.a));
          for (const c of cs.filter((x) => x.crown && x.role === 'crest')) expect(c.a, width + 'px crown crest against the widest cushion below').toBeLessThanOrEqual(0.75 * brMax + 0.01);
          if (pads.length > 1) expect(pads.at(-1)!.PW, width + 'px the apex against the widest pad below').toBeLessThanOrEqual(0.75 * Math.max(...pads.slice(0, -1).map((q) => q.PW)) + 0.01);
        }
        await page.close();
      }
    } finally { await browser.close(); }
  }, 60000);

  it('puts the headline journey in the crown, its crest at most three quarters across the widest cushion below it, beside a desktop tree no cushion wider than one of a pad below, on wood sized from the data, with leaves that lead', async () => {
    const bushy = await grownBushy();
    const server = await startUi({ dir: bushy.dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      const seen: Record<string, { nL: number; D: number }> = {};
      for (const [name, state] of [['plotline', folded('plotline-seats.jsonl')], ['tracegrove', folded('tracegrove-max.jsonl')], ['bushy', bushy.state]] as const) {
        for (const width of [1440, 768, 390]) {
          const page = await treePage(browser, server.url, state, { width, reduce: true });
          await page.waitForTimeout(400);
          const f = await page.evaluate(form), at = name + ' ' + width + 'px';
          expect(f.bad, at).toEqual([]);
          expect(f.crown, at + ' crown').toBe(f.head);
          if (width === 1440) {
            seen[name] = { nL: f.nL, D: f.D };
            expect(f.L, at + ' leaf length').toBeGreaterThanOrEqual(18);
            expect(f.stem, at + ' stem').toBeLessThanOrEqual(8.5);
            // at rest the side panel is empty, and the journey the Journeys card opens first, failing or headline, is the crown's
            expect(await page.getByTestId('grow-inspector').count(), at + ' panel at rest').toBe(0);
            const lead = page.locator('[data-testid="grow-scenarios"] details.gb-jr[open]').first();
            await lead.waitFor();
            expect(await lead.evaluate((d) => d.classList.contains('failed')), at + ' lead journey failing').toBe(f.failing);
            expect(await lead.locator('.gb-hd .tt').evaluate((e) => { const c = e.cloneNode(true) as Element; c.querySelectorAll('.by').forEach((b) => b.remove()); return c.textContent; })).toBe(f.title.replace(/`/g, ''));
          } else if (width < 500) expect(f.L, at + ' leaf length').toBeGreaterThanOrEqual(11);
          // each failure hangs just beneath its cushion's underside, on a twig that shows (form's bad list); none sits on the
          // cushion's rim, where its stem would leave wood the cushion hides
          expect(f.over, at + ' on the rim').toEqual([]);
          expect(f.below, at + ' hanging beneath').toBe(f.hung);
          for (const o of f.over) { expect(o, at + ' over the rim').toBeGreaterThan(0.12); expect(o, at + ' over the rim').toBeLessThan(0.5); }
          if (name !== 'plotline') expect(f.hung, at).toBeGreaterThan(0);
          if (name === 'bushy') expect(f.halos, at).toBeGreaterThan(0);
          await page.close();
        }
      }
      // a tree with fewer leaves stands on a slimmer trunk
      const by = Object.values(seen).sort((a, b) => a.nL - b.nL);
      for (let i = 1; i < by.length; i++) expect(by[i]!.D, JSON.stringify(by)).toBeGreaterThanOrEqual(by[i - 1]!.D);
      expect(by[0]!.D, JSON.stringify(by)).toBeLessThan(by[by.length - 1]!.D);
    } finally { await browser.close(); }
  }, 180000);

  it('grows the branch of what the headline journey refuses from the knot where its scenarios break, or end', async () => {
    const { dir, state } = await grownWithFailure();
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      let unbroken = 0;
      // each fixture's branches of what its headline journey refuses, and the knot each grows from, read off its runs and
      // routes: plotline's guard branch from POST /seats, the hop its failed scenario broke after; tracegrove's from
      // POST /api/grow, where three of its four guards end; and the grown failure's from POST /refunds, the one route its
      // scenarios call (past it lies only Stripe, a root)
      const pinned: Record<string, Record<string, string>> = { plotline: { 'j1~guard': 'POST /seats' }, tracegrove: { 'j1~guard': 'POST /api/grow' }, failed: { 'j1~guard': 'POST /refunds' } };
      for (const [name, s] of [['plotline', folded('plotline-seats.jsonl')], ['tracegrove', folded('tracegrove-max.jsonl')], ['failed', state]] as const) {
        const page = await treePage(browser, server.url, s, { width: 1440, reduce: true });
        await page.waitForTimeout(400);
        const got = await page.evaluate(refusals, pinned[name]!);
        expect(got.map((r) => r.id).sort(), name).toEqual(Object.keys(pinned[name]!).sort());
        // its collar is that knot: the branch's first point within the knot's boss and six pixels, on the side the boss stands
        for (const r of got) {
          expect(r.d, name + ' ' + r.id + ' at ' + r.end).toBeLessThanOrEqual(r.ra + 6);
          expect(r.side, name + ' ' + r.id + ' on its knot\'s convex side').toBe(true);
          if (!r.failed) unbroken++;
        }
        await page.close();
      }
      // and a branch none of whose scenarios failed sits at the last hop they run
      expect(unbroken).toBeGreaterThan(0);
    } finally { await browser.close(); }
  }, 90000);

  it('keeps a leaf still to prove an outline on a dark page: a pass-green rim over an opaque neutral fill a step off the page, never read as passed, and no flow yet a pale leaf under a dashed rim, never a hole, the lists and the legend marking a leaf to prove and one with no flow yet as the tree does', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    // a colour as the page paints it, whatever space it was mixed in, as CIE L*a*b* and its luminance; none or clear is a hole
    const paint = () => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const rgba = (c: string) => { if (c === 'none') return null; ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data; return a! < 200 ? null : [r! / 255, g! / 255, b! / 255]; };
      (window as any).__lab = (c: string) => {
        const v = rgba(c); if (!v) return null;
        const lin = v.map((x) => (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4));
        const X = (.4124 * lin[0]! + .3576 * lin[1]! + .1805 * lin[2]!) / .95047, Y = .2126 * lin[0]! + .7152 * lin[1]! + .0722 * lin[2]!, Z = (.0193 * lin[0]! + .1192 * lin[1]! + .9505 * lin[2]!) / 1.08883;
        const f = (t: number) => (t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
        // (lum: the luminance the no-hole check has always read, weighted over the painted values)
        return { L: 116 * f(Y) - 16, a: 500 * (f(X) - f(Y)), b: 200 * (f(Y) - f(Z)), lum: .2126 * v[0]! + .7152 * v[1]! + .0722 * v[2]! };
      };
    };
    try {
      for (const width of [1440, 390]) {
        // a passed leaf, from the plotline grow
        const pl = await treePage(browser, server.url, folded('plotline-seats.jsonl'), { width, scheme: 'dark', reduce: true });
        await pl.evaluate(paint);
        const pass = await pl.evaluate(() => { const e = document.querySelector('.gw-svg.gb .gb-lf.pass:not(.gone):not(.pv-out) .blade'); return e ? (window as any).__lab(getComputedStyle(e).fill) : null; });
        expect(pass, width + 'px a passed leaf').not.toBeNull();
        await pl.close();
        const page = await treePage(browser, server.url, folded('tracegrove-max.jsonl'), { width, scheme: 'dark', reduce: true });
        await page.waitForTimeout(400);
        await page.evaluate(paint);
        const look = await page.evaluate(() => {
          const lab = (window as any).__lab, bg = lab(getComputedStyle(document.body).backgroundColor);
          const each = (sel: string) => Array.from(document.querySelectorAll(sel)).map((e) => { const c = getComputedStyle(e); return { fill: lab(c.fill), stroke: lab(c.stroke), sw: parseFloat(c.strokeWidth), bud: !!e.closest('.bud') }; });
          return { bg, prove: each('.gw-svg.gb .gb-lf:is(.in,.idle):not(.gone):not(.pv-add):not(.pv-out):not(.pre) .blade'), none: Array.from(document.querySelectorAll('.gw-svg.gb .gb-lf.none:not(.gone):not(.bud) .blade')).map((e) => { const c = getComputedStyle(e); return { fill: c.fill, paint: lab(c.fill), stroke: lab(c.stroke), dash: c.strokeDasharray }; }) };
        });
        expect(look.prove.length, width + 'px').toBeGreaterThan(3);
        const hue = (c: { a: number; b: number }) => Math.atan2(c.b, c.a) * 180 / Math.PI;
        for (const l of look.prove) {
          // an opaque neutral fill a step off the page: neither green nor the page, and no hole
          expect(l.fill, width + 'px a leaf to prove with no fill').not.toBeNull();
          expect(Math.abs(l.fill!.a), width + 'px fill a*').toBeLessThan(6);
          expect(Math.abs(l.fill!.b), width + 'px fill b*').toBeLessThan(6);
          expect(l.fill!.L, width + 'px fill a step off the page').toBeGreaterThanOrEqual(look.bg.L + 3);
          // rimmed in the passed leaf's green, so it reads as a leaf of the same kind not yet filled
          expect(l.stroke, width + 'px a leaf to prove with no rim').not.toBeNull();
          expect(Math.abs(hue(l.stroke!) - hue(pass!)), width + 'px rim hue against a passed leaf').toBeLessThanOrEqual(10);
          expect(Math.hypot(l.stroke!.a, l.stroke!.b), width + 'px rim chroma').toBeGreaterThan(20);
          if (!l.bud) expect(l.sw, width + 'px rim width').toBeGreaterThanOrEqual(1.45);
          // and never read as passed: twenty L* or more from a passed leaf's fill
          expect(Math.abs(pass!.L - l.fill!.L), width + 'px L* gap to a passed leaf').toBeGreaterThanOrEqual(20);
        }
        // a leaf with no flow yet stays a pale leaf, never the page showing through: an opaque fill well above the page, under a
        // dashed rim of a light green that stands off the page
        expect(look.none.length, width + 'px').toBeGreaterThan(0);
        for (const l of look.none) {
          expect(l.fill, width + 'px no-flow leaf with no fill').not.toBe('none');
          expect(l.paint, width + 'px no-flow leaf with a clear fill').not.toBeNull();
          expect((l.paint?.lum ?? -1) - look.bg.lum, width + 'px no-flow leaf against the page').toBeGreaterThan(0.3);
          expect(l.dash, width + 'px no-flow leaf rim').not.toBe('none');
          expect(l.stroke, width + 'px no-flow leaf with no rim').not.toBeNull();
          expect(l.stroke!.L - look.bg.L, width + 'px no-flow rim against the page').toBeGreaterThan(30);
        }
        // the lists' glyphs and the legend's marks draw a leaf to prove as the tree does, and one with no flow yet as the tree
        // does too: a pale leaf under a dashed rim, never a hole
        await explain(page);
        const marks = await page.evaluate(() => {
          const lab = (window as any).__lab, bg = lab(getComputedStyle(document.body).backgroundColor);
          // (what a mark sits on: the nearest box under it that paints a background)
          const back = (e: Element) => { for (let a = e.parentElement; a; a = a.parentElement) { const v = lab(getComputedStyle(a).backgroundColor); if (v) return v; } return bg; };
          const each = (sel: string) => Array.from(document.querySelectorAll(sel)).map((e) => { const c = getComputedStyle(e); return { where: e.closest('.gw-legend') ? 'legend' : e.closest('.gw-g') ? 'list' : 'other', raw: c.fill, fill: lab(c.fill), stroke: lab(c.stroke), dash: c.strokeDasharray, back: back(e) }; });
          return { bg, prove: each('.gw-sw .lf.in'), none: each('.gw-sw .lf.none') };
        });
        expect(marks.prove.filter((l) => l.where === 'legend').length, width + 'px the legend’s mark to prove').toBeGreaterThan(0);
        expect(marks.prove.filter((l) => l.where === 'list').length, width + 'px a list’s glyph to prove').toBeGreaterThan(0);
        for (const l of marks.prove) {
          const at = width + 'px ' + l.where + ' mark to prove';
          expect(l.fill, at + ' with no fill').not.toBeNull();
          expect(Math.abs(l.fill!.a), at + ' fill a*').toBeLessThan(6);
          expect(Math.abs(l.fill!.b), at + ' fill b*').toBeLessThan(6);
          expect(l.fill!.L, at + ' fill a step off the page').toBeGreaterThanOrEqual(Math.max(marks.bg.L, l.back.L) + 3);
          expect(l.stroke, at + ' with no rim').not.toBeNull();
          expect(Math.abs(hue(l.stroke!) - hue(pass!)), at + ' rim hue against a passed leaf').toBeLessThanOrEqual(10);
          expect(Math.hypot(l.stroke!.a, l.stroke!.b), at + ' rim chroma').toBeGreaterThan(20);
          expect(Math.abs(pass!.L - l.fill!.L), at + ' L* gap to a passed leaf').toBeGreaterThanOrEqual(20);
        }
        expect(marks.none.filter((l) => l.where === 'legend').length, width + 'px the legend’s mark for no flow yet').toBeGreaterThan(0);
        for (const l of marks.none) {
          const at = width + 'px ' + l.where + ' mark for no flow yet';
          expect(l.dash, at + ' rim').not.toBe('none');
          expect(l.raw, at + ' with no fill').not.toBe('none');
          expect(l.fill, at + ' with a clear fill').not.toBeNull();
          expect((l.fill?.lum ?? -1) - Math.max(marks.bg.lum, l.back.lum), at + ' against the page').toBeGreaterThan(0.3);
          // (the same paint as the tree's own leaf with no flow yet)
          for (const k of ['L', 'a', 'b'] as const) expect(Math.abs(l.fill![k] - look.none[0]!.paint![k]), at + ' ' + k + '* against the tree’s').toBeLessThanOrEqual(2);
        }
        await page.close();
      }
    } finally { await browser.close(); }
  }, 60000);

  it('draws a leaf with no flow yet as one in the paint its pad first says so: a mode chosen and nothing run yet, each such leaf is dashed and each pad counts as many as it draws', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      // the plotline grow as it stands the moment its mode is chosen, before any scenario runs
      const s = freshGrow();
      for (const line of readFileSync(join(import.meta.dirname, 'fixtures', 'grow-logs', 'plotline-seats.jsonl'), 'utf8').split('\n')) {
        if (!line.trim()) continue;
        const ev = JSON.parse(line) as GrowEvent; applyGrow(s, ev);
        if (ev.kind === 'mode.chosen') break;
      }
      for (const width of [1440, 390]) {
        const page = await growPage(browser, server.url, s, width, width < 500);
        await page.waitForTimeout(600);
        const seen = await page.evaluate(() => {
          const gw = (0, eval)('gw'), B = gw.B, S = gw.state, out: string[] = [];
          let none = 0, drawn = 0;
          for (const x of S.scenarios as Array<{ id: string; flow?: string | null }>) {
            const el = B.leaf[x.id] as Element | undefined;
            if (!el || el.classList.contains('gone') || el.classList.contains('pv-out')) continue;
            drawn++;
            const want = x.flow ? 'in' : 'none';
            if (!el.classList.contains(want)) out.push(x.id + ' is drawn "' + el.getAttribute('class') + '" where its pad says ' + (x.flow ? 'to prove' : 'no flow yet'));
            if (!x.flow) none++;
          }
          // the pads' words, where pads carry words (on a phone a pad wears its badge), count the same leaves
          const said = (Object.values(B.lbl) as Array<{ el: Element }>).map((l) => l.el.textContent || '').join(' · ');
          const counted = [...said.matchAll(/(\d+) no flow yet/g)].reduce((a, m) => a + Number(m[1]), 0);
          return { none, drawn, counted, said, out, narrow: !!B.L.narrow };
        });
        expect(seen.drawn, width + 'px').toBeGreaterThan(2);
        expect(seen.none, width + 'px a leaf with no flow yet').toBeGreaterThan(0);
        if (!seen.narrow) expect(seen.counted, width + 'px ' + seen.said).toBe(seen.none);
        expect(seen.out, width + 'px').toEqual([]);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 60000);

  it('grows Max out of the wood: limbs from their parents, bosses on the bend, shoots apart and each count the swollen tip of its own shoot, existing flows as graft buds', async () => {
    const { dir, state } = await grownBushy();
    // four existing flows that reach one part on the first journey
    const j1 = state.journeys[0]!, unit = j1.units.find((id) => state.scenarios.some((x) => x.unit === id && x.mode === 'max' && !x.journey)) ?? j1.units[0]!;
    const src = { ...(state.scenarios.find((x) => x.unit === unit) ?? state.scenarios[0]!) };
    delete src.level; delete src.polarity;
    for (let i = 0; i < 4; i++) state.scenarios.push({ ...src, id: 'rg' + i, unit, journey: null, scenarioKind: 'regression', mode: 'max', title: 'An existing flow ' + (i + 1) + ' still holds', flow: 'flow.' + i, criteria: [], modeWhy: 'regression' });
    // and parts checked on their own, one to three on each part of both journeys
    state.journeys.flatMap((j) => j.units).forEach((id, i) => {
      for (let k = 0; k <= i % 3; k++) state.scenarios.push({ ...src, id: 'pc' + i + '-' + k, unit: id, journey: null, level: 'part', scenarioKind: 'happy', mode: 'max', title: 'Part ' + id + ' alone ' + (k + 1), flow: null, criteria: [], modeWhy: 'part on its own' });
    });
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [width, scheme] of [[1440, 'light'], [390, 'dark']] as const) {
        const page = await browser.newPage({ viewport: { width, height: 1000 }, colorScheme: scheme, reducedMotion: 'reduce' });
        await page.goto(server.url);
        await page.getByRole('button', { name: 'Discover', exact: true }).first().click();
        await page.getByTestId('grow').waitFor();
        const paint = (st: typeof state) => page.evaluate(({ s, v }) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.state = s; w.gw.view = v; w.gw.saved = Date.now(); w.growPaint(); }, { s: st, v: growView(st) });
        // drafting brings the existing flows in one by one: a tree first drawn with one of them grows a bud for each that follows
        const early = { ...state, scenarios: state.scenarios.filter((x) => !/^rg[123]$/.test(x.id)) };
        await paint(early);
        await page.getByTestId('grow-view-grove').click();
        await expect.poll(() => page.evaluate(() => Object.keys((0, eval)('gw').B?.pad ?? {}).length)).toBeGreaterThan(0);
        expect(await page.evaluate(() => ((0, eval)('gw').B.graftR ?? []).length), width + 'px').toBe(1);
        await paint(state);
        const g = await page.evaluate(growth);
        expect(g.bad, width + 'px').toEqual([]);
        expect(g.limbs, width + 'px').toBeGreaterThan(2);
        expect(g.knots, width + 'px').toBeGreaterThan(2);
        expect(g.shoots, width + 'px').toBeGreaterThan(1);
        expect(g.rings.length, width + 'px').toBe(4);
        for (const a of g.rings) expect(a).toMatch(/^Existing flow it re-checks: An existing flow \d still holds, /);
        const gb = await page.evaluate(graftBuds);
        expect(gb.bad, width + 'px').toEqual([]);
        expect([gb.knots, gb.swellings, gb.counts], width + 'px').toEqual([1, 4, []]);
        // the knot's card counts its part checks and the existing flows that reach it; a graft bud's card says what it is
        const cards = await page.evaluate((id) => {
          const w = (0, eval)('gw'), B = w.B, kn = B.knot[id], ring = B.svg.querySelector('.gb-gr:not(.gone)');
          kn.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
          const knot = B.tip.textContent;
          ring.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
          return { knot, ring: B.tip.textContent };
        }, unit);
        expect(cards.knot).toMatch(/\d+ in Max · (\d+ part checks? · )?4 existing flows/);
        expect(cards.ring).toContain('existing flow');
        expect(cards.ring).toContain('An existing flow');
        // seven flows through that part: five swellings, the fifth carrying the other two as a count bud
        const rg0 = state.scenarios.find((x) => x.id === 'rg0')!;
        await paint({ ...state, scenarios: [...state.scenarios, ...[4, 5, 6].map((i) => ({ ...rg0, id: 'rg' + i, title: 'An existing flow ' + (i + 1) + ' still holds', flow: 'flow.' + i }))] });
        const g7 = await page.evaluate(graftBuds);
        expect(g7.bad, width + 'px seven flows').toEqual([]);
        expect([g7.knots, g7.swellings, g7.counts], width + 'px seven flows').toEqual([1, 5, ['+2']]);
        expect((await page.evaluate(growth)).bad, width + 'px seven flows').toEqual([]);
        await paint(state);
        // every knot's part checks are on its own shoot or dormant bud and nowhere else: its leaves and its count add up to what
        // the Outline rolls up for that knot's parts
        expect(g.tags, width + 'px').toBeGreaterThan(0);
        await page.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = null; w.gw.tree = 'outline'; w.gw.open = { own: true, reg: true }; w.growPaint(); });
        const rolled = await page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('[data-testid="grow-outline"] .gb-bpf > summary'))
          .map((s) => [s.querySelector('.pn')?.textContent ?? '', /^(\d+) part checks?$/.exec(s.querySelector('.gw-facts .tk')?.textContent ?? '')?.[1]]).filter(([, n]) => n).map(([k, n]) => [k, Number(n)])));
        for (const c of g.counts) expect(c.leaves + c.more, width + 'px ' + c.parts.join(', ')).toBe(c.parts.reduce((a, p) => a + (rolled[p] ?? 0), 0));
        expect(g.counts.flatMap((c) => c.parts).filter((p) => rolled[p]).sort(), width + 'px').toEqual(Object.keys(rolled).sort());
        await page.close();
      }
      // On the recorded trees in Max, every count shown is the tip of a shoot that grows from its own knot's boss, or for a root's
      // checks, and only those, from the trunk above that root's flare: never from the soil, the root, bare trunk or the air, and never tied.
      for (const [file, name] of recorded) for (const width of [1440, 390]) {
        const page = await growPage(browser, server.url, { ...folded(file), mode: 'max' }, width, width < 500);
        await page.waitForTimeout(2500);
        const t = await page.evaluate(() => {
          const w = (0, eval)('({ gw })'), B = w.gw.B, L = B.L, out = { n: 0, bad: [] as string[] };
          const bad = (what: string, v?: unknown) => out.bad.push(what + (v === undefined ? '' : ' ' + JSON.stringify(v)));
          const pt = (x: number, y: number) => new DOMPoint(x, y);
          const trunks = (L.trees as any[]).map((T, ti) => (Array.from(B.svg.querySelectorAll('path.w')) as any[]).find((e) => e.__pts && e.__pts.length === T.tp.length && [0, L.xs[ti]].some((X) => Math.hypot(e.__pts[0][0] - T.tp[0][0] - X, e.__pts[0][1] - T.tp[0][1]) < .5))).filter(Boolean) as SVGGeometryElement[];
          if (!trunks.length) bad('no trunk to measure against');
          const inTrunk = (q: number[]) => trunks.some((e) => e.isPointInFill(pt(q[0]!, q[1]!)));
          const knots = [...new Set(Object.values(B.knot))].map((e: any) => e.__geo).filter(Boolean);
          for (const g of [...(B.shootGeo ?? []), ...(B.shootRest ?? [])] as any[]) {
            const tag = g.g?.querySelector('.shtag');
            if (!tag || getComputedStyle(tag).display === 'none' || g.g.closest('.gone')) continue;
            out.n++;
            for (const e of Array.from(tag.querySelectorAll('.shtie')) as SVGPathElement[]) if (e.getAttribute('d') && e.getTotalLength() > 0) bad('count tied by a hairline', g.kid);
            const P = g.pts as number[][] | undefined, m = tag.querySelector('.sbud')?.transform.baseVal.consolidate()?.matrix;
            if (!P || P.length < 2 || !m) { bad('count with no shoot of its own', g.kid); continue; }
            const end = P[P.length - 1]!, base = P[0]!;
            if (Math.hypot(m.e - end[0]!, m.f - end[1]!) >= 1) bad('count off its shoot’s tip', [g.kid, Math.round(Math.hypot(m.e - end[0]!, m.f - end[1]!))]);
            if (!(m.f < L.sy(m.e) - 24)) bad('count within 24 px of the soil', [g.kid, Math.round(L.sy(m.e) - m.f)]);
            // a knot's checks (or a loose part's, on the leader's knot it grows from) from that knot's own boss; a root's, and only a
            // root's, from the trunk, and only above that root's flare: a caliper (the tree's T.D) or more over the soil
            const r = B.root[g.kid] ? (L.roots as any[]).find((q) => q.id === g.kid) : null;
            if (r) {
              const T = L.trees[r.tree ?? 0];
              if (!inTrunk(base)) bad('a root’s shoot off the trunk', [g.kid, base.map(Math.round)]);
              if (!(base[1]! < L.sy(base[0]!) - T.D)) bad('a root’s shoot from its flare, under a caliper over the soil', [g.kid, Math.round(L.sy(base[0]!) - base[1]!), +T.D.toFixed(1)]);
            } else {
              const own = B.knot[g.kid]?.__geo ?? (g.boss && knots.find((k: any) => Math.hypot(k.p[0] - g.boss.p[0], k.p[1] - g.boss.p[1]) < 0.5));
              if (!own) bad('shoot of no drawn knot', g.kid);
              else if (Math.hypot(base[0]! - own.p[0], base[1]! - own.p[1]) > own.ra + 2) bad('shoot off its own knot’s boss', [g.kid, +(Math.hypot(base[0]! - own.p[0], base[1]! - own.p[1]) - own.ra).toFixed(1)]);
            }
            // no more than 3 px of it under the trunk's bark
            let under = 0;
            for (let i = 1; i < P.length; i++) { const a = P[i - 1]!, b = P[i]!, l = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!), n = Math.max(1, Math.ceil(l / .25)); for (let k = 0; k < n; k++) { const f = (k + .5) / n; if (inTrunk([a[0]! + (b[0]! - a[0]!) * f, a[1]! + (b[1]! - a[1]!) * f])) under += l / n; } }
            if (under > 3) bad('shoot runs under the trunk for', [g.kid, +under.toFixed(1)]);
          }
          return out;
        });
        expect(t.bad, name + ' ' + width + 'px').toEqual([]);
        expect(t.n, name + ' ' + width + 'px counts shown').toBeGreaterThan(0);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 120000);

  it('strings the existing flows along the limb, one swelling to a flow, on tracegrove folded in Max and on plotline under Max’s preview', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const width of [1440, 390]) {
        // tracegrove itself in Max: its four existing flows all reach one part
        const page = await growPage(browser, server.url, folded('tracegrove-max.jsonl'), width, width < 500);
        await page.waitForTimeout(2500);
        const g = await page.evaluate(graftBuds);
        expect(g.bad, 'tracegrove ' + width + 'px').toEqual([]);
        expect([g.knots, g.swellings, g.counts], 'tracegrove ' + width + 'px').toEqual([1, 4, []]);
        await page.close();
        // plotline in Minimum with Max pointed at: its existing flows ghost on the tree as Max would grow them
        const min = { ...folded('plotline-seats.jsonl'), asked: false, modeBy: 'you' as const, mode: 'min' as const };
        const pv = await growPage(browser, server.url, min, width);
        await pv.waitForTimeout(1500);
        await pv.getByTestId('grow-mode-max').scrollIntoViewIfNeeded();
        const bb = (await pv.getByTestId('grow-mode-max').boundingBox())!;
        await pv.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 4 });
        await expect.poll(() => pv.getByTestId('grow-mode-preview').innerText().catch(() => '')).toContain('as ghosts on the tree');
        const h = await pv.evaluate(graftBuds);
        expect(h.bad, 'plotline preview ' + width + 'px').toEqual([]);
        expect(h.swellings, 'plotline preview ' + width + 'px').toBe(4);
        await pv.close();
      }
    } finally { await browser.close(); }
  }, 90000);
});
