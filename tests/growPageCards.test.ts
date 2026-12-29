import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { growView } from '../src/authoring/growState.ts';
import { startUi } from '../src/authoring/ui.ts';
import { explain, servers, temp, growPage, folded, recorded, grownBushy, tip, withMax, treePage, paintState, settled, ends, pixels } from './support/growPage.ts';

describe('Grow page: routes and cards', () => {
  it('runs a lit route as sap inside the wood: an amber band about three tenths of the girth, and where it broke the wood itself turned red, about half its girth on the same centre line, feathered in and out, crisp, cut square at both ends and short of the next boss, and no red in the wood at rest', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await growPage(browser, server.url, folded('plotline-seats.jsonl'), 1440);
      await page.waitForTimeout(2500);
      const probe = () => {
        const w = (0, eval)('({ gw, gbHover, gbRoute })'), B = w.gw.B, S = w.gw.state;
        const wood = Array.from(document.querySelector('#gb-wood' + B.N)!.children) as SVGGeometryElement[], pt = (B.svg as SVGSVGElement).createSVGPoint();
        const inside = (els: SVGGeometryElement[]) => (x: number, y: number) => { pt.x = x; pt.y = y; return els.some((e) => e.isPointInFill(pt)); };
        // how far the shape reaches either side of p along the normal n
        const reach = (f: (x: number, y: number) => boolean, p: number[], n: number[]) => [1, -1].map((s) => { let a = -1; for (let t = 0; t < 40; t += .25) { if (f(p[0]! + s * n[0]! * t, p[1]! + s * n[1]! * t)) a = t; else break; } return a; });
        const normal = (q: number[][], i: number) => { const a = q[i]!, b = q[i + 1]!, l = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) || 1; return [-(b[1]! - a[1]!) / l, (b[0]! - a[0]!) / l]; };
        const x = S.scenarios.find((q: { id: string }) => B.leaf[q.id] && S.run[q.id] && S.run[q.id].st === 'fail');
        w.gbHover('s:' + x.id, B.leaf[x.id]);
        const R = w.gbRoute(x), reds = Array.from(B.gRed.querySelectorAll('path.sapw')) as SVGGeometryElement[];
        const red: number[][] = [];
        for (let i = Math.floor(R.red.length * .3); i <= Math.ceil(R.red.length * .7) && i < R.red.length - 1; i++) {
          const n = normal(R.red, i), [w1, w2] = reach(inside(wood), R.red[i], n), [r1, r2] = reach(inside(reds), R.red[i], n);
          red.push([w1! + w2!, r1! + r2!, Math.abs((r1! - r2!) - (w1! - w2!)) / 2, Math.min(w1! - r1!, w2! - r2!)]);
        }
        const glow: number[][] = [];
        for (let i = 0; i < R.main.length - 1; i++) {
          const n = normal(R.main, i), [w1, w2] = reach(inside(wood), R.main[i], n), [g1, g2] = reach(inside([B.sapR]), R.main[i], n);
          if (w1! > 0 && w2! > 0 && w1! + w2! >= 8 && w1! + w2! <= 30) glow.push([w1! + w2!, g1! + g2!, Math.min(w1! - g1!, w2! - g2!)]);
        }
        // outside a knot's boss by at least d: the boss is an ellipse ra along the grain, rb across it
        const off = (q: number[], g: { p: number[]; n: number[]; tg: number[]; ra: number; rb: number }, d: number) => { const u = (q[0]! - g.p[0]!) * g.tg[0]! + (q[1]! - g.p[1]!) * g.tg[1]!, v = (q[0]! - g.p[0]!) * g.n[0]! + (q[1]! - g.p[1]!) * g.n[1]!; return (u / (g.ra + d)) ** 2 + (v / (g.rb + d)) ** 2 >= 1; };
        const geos = Object.keys(B.knot).map((k) => B.knot[k].__geo).filter(Boolean);
        const brk = geos.slice().sort((a: { p: number[] }, b: { p: number[] }) => Math.hypot(a.p[0]! - R.red[0][0], a.p[1]! - R.red[0][1]) - Math.hypot(b.p[0]! - R.red[0][0], b.p[1]! - R.red[0][1]))[0];
        const end = R.red[R.red.length - 1];
        // the red's paint: feathered in and out by its gradient's stops, each stop the sap's red, and no fade laid over it
        const grad = (e: Element) => { const m = (e.getAttribute('fill') || '').match(/^url\((#[^)]+)\)$/); return Array.from((m && document.querySelector(m[1]!))?.querySelectorAll('stop') ?? []); };
        const stops = reds.map((e) => grad(e).map((q) => Number(q.getAttribute('stop-opacity'))));
        const stopColors = reds.flatMap((e) => grad(e).map((q) => getComputedStyle(q).stopColor));
        const fills = reds.map((e) => [e.getAttribute('fill') || '', getComputedStyle(e).opacity]);
        // the amber's width over the last few pixels before the red begins (R.main is a point to the pixel)
        const amberEnd: number[] = [];
        for (let k = 3; k <= 8 && k < R.main.length - 1; k++) { const i = R.main.length - 1 - k, n = normal(R.main, i), [g1, g2] = reach(inside([B.sapR]), R.main[i], n); if (g1! > 0 && g2! > 0) amberEnd.push(g1! + g2!); }
        const cs = (e: Element) => getComputedStyle(e).fill, probeFill = (v: string) => { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.style.fill = v; B.svg.append(r); const f = getComputedStyle(r).fill; r.remove(); return f; };
        // the red's outline, walked every half pixel: none of it outside the limb's bark
        let outline = 0, outside = 0;
        for (const e of reds as SVGPathElement[]) { const n = e.getTotalLength(); for (let s = 0; s < n; s += .5) { const q = e.getPointAtLength(s); outline++; if (!inside(wood)(q.x, q.y)) outside++; } }
        // the shape of each end: where the red begins (or ends), at offsets across it, how far back along the limb's own
        // tangent its outline lies, as an angle off the limb's normal: about 0 for an end cut square, about 20 for a round one
        const square = (from: 'start' | 'end') => {
          const q = R.red as number[][], i = from === 'start' ? 0 : q.length - 1, j = from === 'start' ? Math.min(q.length - 1, 3) : Math.max(0, q.length - 4);
          const a = q[i]!, l = Math.hypot(q[j]![0]! - a[0]!, q[j]![1]! - a[1]!) || 1, t = [(q[j]![0]! - a[0]!) / l, (q[j]![1]! - a[1]!) / l], n = [-t[1]!, t[0]!];
          const f = inside(reds), c = [a[0]! + t[0]! * 4, a[1]! + t[1]! * 4], [h1, h2] = reach(f, c, n), h = Math.min(h1!, h2!);
          const first = (v: number) => { for (let u = -12; u <= 12; u += .05) if (f(a[0]! + t[0]! * u + n[0]! * v, a[1]! + t[1]! * u + n[1]! * v)) return u; return NaN; };
          const u0 = first(0); let worst = 0;
          for (const k of [-.7, -.35, .35, .7]) worst = Math.max(worst, Math.abs(first(k * h) - u0) / Math.abs(k * h));
          return h > 0 && isFinite(worst) ? Math.atan(worst) * 180 / Math.PI : 90;
        };
        const m = (B.svg as SVGSVGElement).getScreenCTM()!, mid = R.red.slice(Math.floor(R.red.length * .3), Math.ceil(R.red.length * .7) + 1).map((q: number[]) => { const s = new DOMPoint(q[0], q[1]).matrixTransform(m); return [s.x, s.y]; });
        const out = { red, glow, stops, stopColors, fills, amberEnd, redTok: probeFill('var(--sap-red)'), dots: (B.sapX.getAttribute('d') || '').length, start: off(R.red[0], brk, 0), clear: geos.filter((g: unknown) => g !== brk).every((g: { p: number[]; n: number[]; tg: number[]; ra: number; rb: number }) => off(end, g, 4)), sap: cs(B.sapR), wood: probeFill('var(--wood)'), filters: reds.map((e) => getComputedStyle(e).filter), outline, outside, ends: [square('start'), square('end')], mid };
        return out;
      };
      // At rest, nothing pointed at and nothing pinned: no red stroke in the wood, and the wood where the scenario broke shows
      // no red, on its spine or either side of it (the knot's own crack and name stay red; they are not on this stretch)
      const rest = () => {
        const w = (0, eval)('({ gw, gbRoute, gbGirth })'), B = w.gw.B, S = w.gw.state;
        const x = S.scenarios.find((q: { id: string }) => B.leaf[q.id] && S.run[q.id] && S.run[q.id].st === 'fail');
        const R = w.gbRoute(x), q = R.red as number[][];
        let m = (B.svg as SVGSVGElement).getScreenCTM()!; const top = new DOMPoint(q[0]![0], q[0]![1]).matrixTransform(m); window.scrollBy(0, top.y - 400); m = (B.svg as SVGSVGElement).getScreenCTM()!;
        const spots: number[][] = [];
        for (let i = 0; i < q.length - 1; i++) {
          const a = q[i]!, b = q[i + 1]!, l = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) || 1, n = [-(b[1]! - a[1]!) / l, (b[0]! - a[0]!) / l], G = w.gbGirth(B, a);
          for (const k of [-.15, 0, .15]) { const s = new DOMPoint(a[0]! + n[0]! * k * G, a[1]! + n[1]! * k * G).matrixTransform(m); spots.push([s.x, s.y]); }
        }
        return { reds: B.gRed.querySelectorAll('path.sapw').length + (B.sapW.getAttribute('d') ? 1 : 0), spots };
      };
      const hot = (c: number[]) => c[0]! - Math.max(c[1]!, c[2]!) > 60;
      const lum = (css: string) => {
        const m = css.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/), n = css.match(/rgba?\((\d+), (\d+), (\d+)/);
        const c = m ? m.slice(1, 4).map(Number) : n!.slice(1, 4).map((x) => Number(x) / 255);
        const lin = c.map((x) => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
        return .2126 * lin[0]! + .7152 * lin[1]! + .0722 * lin[2]!;
      };
      for (const scheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.waitForTimeout(300);
        const at = await page.evaluate(rest);
        expect(at.reds, scheme + ' a red stroke at rest').toBe(0);
        const still = await pixels(browser, (await page.screenshot()).toString('base64'), at.spots);
        expect(still.filter(hot), scheme + ' red in the wood at rest').toEqual([]);
        const r = await page.evaluate(probe);
        await page.waitForTimeout(300);
        // (lit, the same look finds the red on its spine: the look at rest above is one that sees red where there is red)
        const lit = await pixels(browser, (await page.screenshot()).toString('base64'), r.mid);
        expect(lit.filter(hot).length, scheme + ' red on the spine when lit ' + JSON.stringify(lit)).toBeGreaterThan(0);
        await page.evaluate(() => (0, eval)('gbHover')(null));
        // The red is the limb's own wood: inside its body, about half its girth wide (and within a pixel and a half of the
        // amber's width where the amber ends) on the same spine, so amber and red read as one stroke; a crisp red with no blur,
        // feathered in and out along its length by its gradient's stops, every point of its outline inside the bark, and each
        // end cut square across the limb.
        expect(r.red.length, scheme).toBeGreaterThan(0);
        expect(r.amberEnd.length, scheme).toBeGreaterThan(2);
        const aw = r.amberEnd.reduce((a, b) => a + b, 0) / r.amberEnd.length, rw = r.red.reduce((a, q) => a + q[1]!, 0) / r.red.length;
        expect(Math.abs(rw - aw), scheme + ' red ' + rw.toFixed(1) + ' px wide against the amber\'s ' + aw.toFixed(1)).toBeLessThanOrEqual(1.5);
        for (const [wood, red, skew, edge] of r.red) {
          expect(red! / wood!, scheme + ' red/girth').toBeGreaterThanOrEqual(.4);
          expect(red! / wood!, scheme + ' red/girth').toBeLessThanOrEqual(.6);
          expect(skew!, scheme + ' red off the spine').toBeLessThanOrEqual(1.5);
          expect(skew! / wood!, scheme + ' red off the spine, of the girth').toBeLessThanOrEqual(.1);
          expect(edge!, scheme + ' red outside the wood').toBeGreaterThanOrEqual(0);
        }
        expect(r.filters.length, scheme).toBeGreaterThan(0);
        for (const f of r.filters) expect(f, scheme + ' red blurred').toBe('none');
        expect(r.outline, scheme).toBeGreaterThan(10);
        expect(r.outside, scheme + ' red outline outside the bark').toBe(0);
        expect(r.ends.length, scheme).toBe(2);
        for (const a of r.ends) expect(a, scheme + ' red end off the limb’s normal (deg)').toBeLessThanOrEqual(15);
        // It starts past the boss of the hop where it broke and stops four pixels short of any other boss, faded in and out.
        expect(r.start, scheme).toBe(true);
        expect(r.clear, scheme).toBe(true);
        expect(r.fills.length, scheme).toBeGreaterThan(0);
        for (const [attr, op] of r.fills) { expect(attr, scheme + ' red feathered by its gradient').toMatch(/^url\(#/); expect(op, scheme).toBe('1'); }
        expect(r.stops.length, scheme).toBe(r.fills.length);
        for (const s of r.stops) { expect(s[0], scheme).toBe(0); expect(s[s.length - 1], scheme).toBe(0); expect(Math.max(...s), scheme).toBe(1); }
        expect(r.stopColors.length, scheme).toBeGreaterThan(0);
        for (const c of r.stopColors) expect(c, scheme + ' red stop').toBe(r.redTok);
        // Past the break the route is grey dots.
        expect(r.dots, scheme).toBeGreaterThan(0);
        // The glow is a band inside the wood about three tenths of its girth, amber, standing out from the bark.
        expect(r.glow.length, scheme).toBeGreaterThan(3);
        for (const [wood, glow, edge] of r.glow) {
          expect(glow! / wood!, scheme + ' glow/girth ' + wood).toBeGreaterThanOrEqual(.18);
          expect(glow! / wood!, scheme + ' glow/girth ' + wood).toBeLessThanOrEqual(.42);
          expect(edge!, scheme + ' glow outside the wood').toBeGreaterThanOrEqual(0);
        }
        const [hi, lo] = [lum(r.sap), lum(r.wood)].sort((a, b) => b - a);
        expect((hi! + .05) / (lo! + .05), scheme + ' ' + r.sap + ' on ' + r.wood).toBeGreaterThanOrEqual(2.5);
      }
      await page.close();
    } finally { await browser.close(); }
  }, 120000);

  it('runs a failed leaf’s lit route as one chain in hop order: its own wood, round its collar, then hop to hop, amber as far as it ran, red past the break, grey to the last hop’s knot, every lit knot on it, inside the wood and with no corner, pointed at or tapped', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const width of [1440, 390]) {
        const touch = width < 500, page = await growPage(browser, server.url, folded('plotline-seats.jsonl'), width, touch);
        await page.waitForTimeout(2500);
        // the failed leaf, pointed at on a desk and tapped on a phone
        const leaf = await page.evaluate(() => {
          const B = (0, eval)('gw').B, S = (0, eval)('gw').state, x = S.scenarios.find((q: { id: string }) => B.leaf[q.id] && S.run[q.id] && S.run[q.id].st === 'fail');
          const c = B.leaf[x.id].querySelector('.hitc') as SVGGraphicsElement; window.scrollBy(0, c.getBoundingClientRect().top - innerHeight / 2);
          const r = c.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { id: x.id as string, x: r.left + r.width / 2, y: r.top + r.height / 2, top: t ? t.outerHTML.slice(0, 120) : '' };
        });
        if (touch) await page.touchscreen.tap(leaf.x, leaf.y); else await page.mouse.move(leaf.x, leaf.y, { steps: 4 });
        await page.waitForTimeout(400);
        // a lit knot's ring fades in over .2 s; on a busy runner that fade can still be running here, so measure it once it has run
        await page.waitForFunction(() => Array.from(document.querySelectorAll('.gb .kn.on .halo')).every((h) => !h.getAnimations().some((a: Animation) => a.playState === 'running')), null, { timeout: 5000 });
        const r = await page.evaluate((sid) => {
          const w = (0, eval)('({ gw, gbSubs, gbReach })'), B = w.gw.B, M = w.gw.M, S = w.gw.state, L = B.L;
          const x = S.scenarios.find((q: { id: string }) => q.id === sid), j = M.J.find((q: { id: string }) => M.leaves[q.id].includes(x));
          const runs = (el: Element | null | undefined) => (el ? w.gbSubs(el.getAttribute('d')) : []) as number[][][];
          // the chain as drawn: the amber's centre line, then the red's, then the grey dots', each run of each in turn
          const pieces = [...runs(B.sap).map((p) => ({ k: 'amber', p })), ...runs(B.sapW).map((p) => ({ k: 'red', p })), ...runs(B.sapX).map((p) => ({ k: 'grey', p }))];
          const chain: number[][] = [], at: number[] = [], kind: string[] = [], gaps: number[] = [];
          for (const q of pieces) {
            if (chain.length) gaps.push(Math.hypot(q.p[0]![0]! - chain[chain.length - 1]![0]!, q.p[0]![1]! - chain[chain.length - 1]![1]!));
            for (const pt of q.p) { at.push(chain.length ? at[at.length - 1]! + Math.hypot(pt[0]! - chain[chain.length - 1]![0]!, pt[1]! - chain[chain.length - 1]![1]!) : 0); chain.push(pt); kind.push(q.k); }
          }
          // where a point falls along the chain: the arc length of the nearest point on it, and how far off it lies
          const along = (p: number[]) => { let best = [1e9, 0]; for (let i = 1; i < chain.length; i++) { const a = chain[i - 1]!, b = chain[i]!, dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / l)), d = Math.hypot(p[0]! - a[0]! - t * dx, p[1]! - a[1]! - t * dy); if (d < best[0]!) best = [d, at[i - 1]! + t * Math.sqrt(l)]; } return best as [number, number]; };
          // the turn where one piece hands on to the next, and round the collar where the leaf's wood meets the leader: over three
          // pixels either side, so a corner turns its whole angle in that span
          const dirAt = (s0: number, s1: number) => { const p = (s: number) => { let i = at.findIndex((v) => v >= s); if (i <= 0) i = Math.max(1, i < 0 ? chain.length - 1 : 1); const f = (s - at[i - 1]!) / ((at[i]! - at[i - 1]!) || 1); return [chain[i - 1]![0]! + (chain[i]![0]! - chain[i - 1]![0]!) * f, chain[i - 1]![1]! + (chain[i]![1]! - chain[i - 1]![1]!) * f]; }; const a = p(s0), b = p(s1); return Math.atan2(b[1]! - a[1]!, b[0]! - a[0]!); };
          const total = at[at.length - 1]!, turnAt = (s: number) => { let d = Math.abs(dirAt(s, s + 3) - dirAt(s - 3, s)) * 180 / Math.PI; if (d > 180) d = 360 - d; return d; };
          const T = L.trees.find((t: { tp: number[][] }, ti: number) => t.tp.some((q) => Math.hypot(q[0]! + L.xs[ti]! - B.pos[j.units[0]][0], q[1]! - B.pos[j.units[0]][1]) < 2)) || L.trees[0], X = L.xs[L.trees.indexOf(T)]!;
          const lead = (p: number[]) => Math.min(...T.tp.map((q: number[]) => Math.hypot(q[0]! + X - p[0]!, q[1]! - p[1]!)));
          let ci = chain.findIndex((p) => lead(p) < 1); if (ci < 0) ci = 0;
          const joins: number[] = []; { let n = 0; for (const q of pieces.slice(0, -1)) { n += q.p.length; joins.push(at[n - 1]!); } }
          const spots = [...joins, ...Array.from({ length: 33 }, (_, i) => at[ci]! - 14 + i * .625)].filter((v) => v >= 3 && v <= total - 3);
          let turn = 0, turnWhere = 0; for (const v of spots) { const d = turnAt(v); if (d > turn) { turn = d; turnWhere = v; } }
          // the hops the chain passes, in the order it passes them
          const hops = j.units.filter((id: string) => B.knot[id] && !B.root[id]).map((id: string) => { const g = B.knot[id].__geo, [d, s] = along(B.pos[id]); return { id, d, s, ra: g.ra, i: j.units.indexOf(id) }; }).filter((h: { d: number; ra: number }) => h.d <= h.ra + 3);
          const reach = w.gbReach(M, j, x), red0 = pieces.find((q) => q.k === 'red'), brk = red0 ? along(red0.p[0]!)[1] : Infinity;
          // every amber point, centre line and band, along the chain
          const pts = (el: SVGGeometryElement) => { const o: number[][] = []; if (!el.getAttribute('d')) return o; const n = el.getTotalLength(); for (let s = 0; s <= n; s += .5) { const q = el.getPointAtLength(s); o.push([q.x, q.y]); } return o; };
          const amber = [B.sap, B.sapR, B.sapU, B.sapS].filter(Boolean).flatMap((e: SVGGeometryElement) => pts(e)), amberPast = amber.filter((p) => along(p)[1] > brk + .5).length;
          // a spur up the leader to a reached hop above where the leaf's wood joins it: each ends on the amber, within 2 px
          const spurs = runs(B.sapS), spurEnds = spurs.map((q) => along(q[q.length - 1]!)[0]);
          // every hop on the leader the scenario reached is lit; and a lit knot's ring sits inside its boss, never on the bark
          const unlit = [...reach.lit].filter((id: string) => B.knot[id] && !B.root[id] && B.knot[id].__on === 't' && !B.knot[id].classList.contains('on')).map((id: string) => (M.U[id] || {}).label || id);
          const rings = [...new Set(Object.values(B.knot))].filter((el: any) => el.classList.contains('on') && el.__geo).map((el: any) => { const h = el.querySelector('.halo') as SVGEllipseElement, cs = getComputedStyle(h), sw = parseFloat(cs.strokeWidth) || 0; return { id: el.__ids[0] as string, fill: cs.fill, sw, op: +cs.opacity, a: +h.getAttribute('rx')! + sw / 2 - el.__geo.ra, b: +h.getAttribute('ry')! + sw / 2 - el.__geo.rb }; });
          // inside the wood: the bark the drawing clips to, the twigs, and above the soil
          const wood = [...Array.from(document.querySelector('#gb-wood' + B.N)!.children), ...Array.from(B.svg.querySelectorAll('path.tw'))] as SVGGeometryElement[];
          const inWood = (p: number[]) => wood.some((e) => e.isPointInFill(new DOMPoint(p[0], p[1])));
          const drawn = (Array.from(B.svg.querySelectorAll('.sap, .sapr, .sapu')) as SVGGeometryElement[]).filter((e) => getComputedStyle(e).display !== 'none').flatMap((e) => pts(e).map((p) => [p, e.getAttribute('class')] as const));
          const out = drawn.filter(([p]) => !inWood(p)).map(([p, c]) => c + ' ' + p.map((v) => v.toFixed(1)).join(',')), sunk = drawn.filter(([p]) => p[1]! >= L.sy(p[0]!)).length;
          const first = hops.slice().sort((a: { s: number }, b: { s: number }) => a.s - b.s)[0], last = hops.slice().sort((a: { s: number }, b: { s: number }) => b.s - a.s)[0];
          const before = first ? pieces.filter((q) => q.k !== 'amber' && along(q.p[0]!)[1] < first.s - .5).length : -1;
          const amberTo = first ? Math.max(...pieces.filter((q) => q.k === 'amber').map((q) => along(q.p[q.p.length - 1]!)[1])) : 0;
          const greyEnd = pieces.filter((q) => q.k === 'grey').map((q) => along(q.p[q.p.length - 1]!)[1]);
          // every knot that lights is one the amber or the red runs through, within three pixels of its boss
          const sapRuns = [...pieces.filter((q) => q.k !== 'grey').map((q) => q.p), ...spurs], segP = (p: number[], a: number[], b: number[]) => { const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / l)); return Math.hypot(p[0]! - a[0]! - t * dx, p[1]! - a[1]! - t * dy); };
          const near = (p: number[]) => Math.min(1e9, ...sapRuns.flatMap((P) => P.slice(1).map((q, i) => segP(p, P[i]!, q))));
          const litOff = [...new Set(Object.values(B.knot))].filter((el: any) => el.classList.contains('on') && el.__geo && near(B.pos[el.__ids[0]]) > el.__geo.ra + 3).map((el: any) => (el.__ids as string[]).map((id) => (M.U[id] || {}).label || id).join('+'));
          return { litOff, unlit, rings, spurEnds, lit: String(w.gw.hov || w.gw.pinned), kinds: pieces.map((q) => q.k), gaps, turn, turnWhere, collar: at[ci]!, total, hops: hops.map((h: { id: string; s: number; i: number }) => [h.i, h.s]), brk, amberPast, out: out.slice(0, 8), nOut: out.length, nDrawn: drawn.length, sunk,
            hand: first ? { reached: reach.lit.has(first.id), s: first.s, before, amberTo } : null, last: last ? last.s + last.ra + 3 : 0, lastId: last ? last.id : '', greyEnd };
        }, leaf.id);
        const at = width + 'px';
        // one chain: amber, then red, then grey, each run starting within 2 px of where the one before it ended
        expect(r.lit, at + ' ' + leaf.top).toBe('s:' + leaf.id);
        expect(r.kinds.length, at).toBeGreaterThanOrEqual(3);
        expect(r.kinds.join(' '), at).toMatch(/^(amber )+(red )+(grey ?)+$/);
        for (const g of r.gaps) expect(g, at + ' gap between pieces').toBeLessThanOrEqual(2);
        // the hops it passes are passed in the journey's order, and the grey stops at the last hop's knot, not in the nebari
        expect(r.hops.length, at).toBeGreaterThanOrEqual(2);
        for (let i = 1; i < r.hops.length; i++) { expect(r.hops[i]![0], at).toBeGreaterThan(r.hops[i - 1]![0]!); expect(r.hops[i]![1], at + ' hop order').toBeGreaterThan(r.hops[i - 1]![1]!); }
        for (const e of r.greyEnd) expect(e, at + ' grey past ' + r.lastId).toBeLessThanOrEqual(r.last);
        // no knot glows that the sap does not run through, and every hop on the leader it reached glows: one above where the
        // leaf's wood joins the leader is reached by a spur of amber down the leader that ends on the route
        expect(r.litOff, at + ' a lit knot off the sap').toEqual([]);
        expect(r.unlit, at + ' a reached hop on the leader not lit').toEqual([]);
        for (const e of r.spurEnds) expect(e, at + ' a spur ending off the amber').toBeLessThanOrEqual(2);
        // a lit knot is a fine ring (1.5 px, no fill) just inside its boss: nothing of it on the bark round the boss
        expect(r.rings.length, at).toBeGreaterThan(0);
        for (const g of r.rings) { expect(g.fill, at + ' ' + g.id + ' ring filled').toBe('none'); expect(g.sw, at + ' ' + g.id).toBe(1.5); expect(g.op, at + ' ' + g.id).toBe(1); expect(Math.max(g.a, g.b), at + ' ' + g.id + ' ring past its boss').toBeLessThanOrEqual(0); }
        // no amber past the break
        expect(isFinite(r.brk), at).toBe(true);
        expect(r.amberPast, at + ' amber points past the break').toBe(0);
        // the leaf's own wood is amber as its collar hop was reached, and runs into the leader with nothing grey or red between
        expect(r.hand, at).not.toBeNull();
        expect(r.hand!.reached, at).toBe(true);
        expect(r.hand!.before, at + ' grey or red before the collar').toBe(0);
        expect(r.hand!.amberTo, at + ' amber to the collar').toBeGreaterThanOrEqual(r.hand!.s);
        // all of it in the wood, above the soil, with no corner where one piece hands on to the next or round the collar
        expect(r.nDrawn, at).toBeGreaterThan(50);
        expect(r.out, at + ' route outside the wood (' + r.nOut + ')').toEqual([]);
        expect(r.sunk, at + ' route under the soil').toBe(0);
        expect(r.collar, at + ' the route reaches the leader').toBeGreaterThan(10);
        expect(r.turn, at + ' turn at ' + r.turnWhere.toFixed(1) + ' of ' + r.total.toFixed(1) + ' (collar ' + r.collar.toFixed(1) + ')').toBeLessThanOrEqual(35);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 120000);

  it('runs a running journey’s sap up its wood from the soil to where its pad’s foliage begins: never under the soil, over a cushion or out of the wood', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [file, name] of recorded) for (const width of [1440, 390]) {
        const S0 = folded(file), page = await growPage(browser, server.url, S0, width);
        const js = await page.evaluate(() => { const M = (0, eval)('gw').M; return M.J.map((j: { id: string }) => M.leaves[j.id].map((x: { id: string }) => x.id)) as string[][]; });
        let seen = 0;
        for (const ids of js) {
          if (!ids.length) continue;
          const s = { ...S0, run: { ...S0.run, ...Object.fromEntries(ids.map((id) => [id, { st: 'run' }])) } };
          await page.evaluate(({ s, v }) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.state = s; w.gw.view = v; w.gw.saved = Date.now(); w.growPaint(); }, { s, v: growView(s as never) });
          await page.waitForTimeout(300);
          const r = await page.evaluate(() => {
            const B = (0, eval)('gw').B, L = B.L, svg = B.svg as SVGSVGElement, pt = svg.createSVGPoint();
            const fills = (Array.from(svg.querySelectorAll('.pfill')) as SVGGeometryElement[]).filter((f) => f.getBoundingClientRect().width > 0 && getComputedStyle(f.closest('.cush') ?? f).display !== 'none' && !f.closest('.off, .gone, .cut'));
            const inEl = (e: SVGGeometryElement, x: number, y: number) => { const m = e.getScreenCTM()!.inverse().multiply(svg.getScreenCTM()!), q = new DOMPoint(x, y).matrixTransform(m); pt.x = q.x; pt.y = q.y; return e.isPointInFill(pt); };
            const wood = [...Array.from(document.querySelector('#gb-wood' + B.N)!.children), ...Array.from(svg.querySelectorAll('path.tw'))] as SVGGeometryElement[];
            const out = { n: 0, live: 0, sunk: [] as string[], over: [] as string[], off: [] as string[] };
            for (const e of Array.from(svg.querySelectorAll('.vein.live')) as SVGPathElement[]) {
              if (getComputedStyle(e).display === 'none' || !e.getAttribute('d')) continue;
              out.live++;
              const n = e.getTotalLength(), at = (q: DOMPoint) => Math.round(q.x) + ',' + Math.round(q.y);
              for (let l = 0; l <= n; l += 0.5) {
                const q = e.getPointAtLength(l); out.n++;
                if (q.y >= L.sy(q.x)) out.sunk.push(at(q));
                if (fills.some((f) => inEl(f, q.x, q.y))) out.over.push(at(q));
                if (!wood.some((w) => w.isPointInFill(new DOMPoint(q.x, q.y)))) out.off.push(at(q));
              }
            }
            return { ...out, sunk: out.sunk.slice(0, 6), over: out.over.slice(0, 6), off: out.off.slice(0, 6), nS: out.sunk.length, nO: out.over.length, nW: out.off.length };
          });
          const at = name + ' ' + width + 'px ' + ids[0];
          seen += r.live;
          expect(r.sunk, at + ' under the soil (' + r.nS + ' of ' + r.n + ')').toEqual([]);
          expect(r.over, at + ' over a cushion (' + r.nO + ' of ' + r.n + ')').toEqual([]);
          expect(r.off, at + ' out of the wood (' + r.nW + ' of ' + r.n + ')').toEqual([]);
        }
        expect(seen, name + ' ' + width + 'px').toBeGreaterThan(1);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 180000);

  it('keeps every card’s words inside its border, sizes it to its longest name, sets its prose in the UI sans, and never ends one of its lines on a dot', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [file, name] of recorded) {
        const state = folded(file);
        for (const width of [1440, 768, 390]) {
          const phone = width < 480;
          const page = await growPage(browser, server.url, state, width, phone);
          await page.waitForTimeout(2500);
          const seen = await page.evaluate((phone) => {
            const w = (0, eval)('({ gw, gbHover, growPaint })'), B = w.gw.B, out: string[] = [];
            const things: Array<[string, Element]> = [];
            for (const id of Object.keys(B.leaf)) if (!B.leaf[id].classList.contains('gone') && B.leaf[id].getBoundingClientRect().width) things.push(['s:' + id, B.leaf[id]]);
            for (const id of Object.keys(B.root)) things.push(['u:' + id, B.root[id]]);
            for (const k of Object.keys(B.klbl)) if (B.knot[k]) things.push(['u:' + B.knot[k].__ids[0], B.knot[k]]);
            let cards = 0;
            const check = (k: string) => {
              const tip = w.gw.B.tip as HTMLElement;
              if (!tip || tip.hidden) { out.push(k + ': no card'); return; }
              cards++;
              const cs = getComputedStyle(tip), r = tip.getBoundingClientRect(), px = (v: string) => parseFloat(v) || 0;
              const L = r.left + px(cs.borderLeftWidth) + px(cs.paddingLeft) - 1, R = r.right - px(cs.borderRightWidth) - px(cs.paddingRight) + 1, T = r.top + px(cs.borderTopWidth) - 1, Bo = r.bottom - px(cs.borderBottomWidth) + 1;
              if (tip.scrollWidth > tip.clientWidth + .5) out.push(k + ': its words scroll sideways');
              // every line of every text in the card stays inside its padding (a dot clipped at a line's start is meant to be out of view)
              const walk = document.createTreeWalker(tip, NodeFilter.SHOW_TEXT);
              for (let n = walk.nextNode(); n; n = walk.nextNode()) {
                const el = n.parentElement!;
                if (!(n.textContent ?? '').trim() || el.closest('.sp') || el.closest('.gb-x')) continue;
                const rg = document.createRange(); rg.selectNodeContents(n);
                if (Array.from(rg.getClientRects()).some((q) => q.width > .5 && (q.left < L || q.right > R || q.top < T || q.bottom > Bo))) out.push(k + ': "' + (n.textContent ?? '').trim().slice(0, 40) + '" runs over its border');
              }
              // a dot between facts goes with the fact after it, so no line ends on one
              for (const sp of Array.from(tip.querySelectorAll('.gw-sl .sp'))) {
                const t = sp.nextElementSibling, a = sp.getBoundingClientRect(), b = t ? t.getClientRects()[0] : null;
                if (b && Math.abs(a.top - b.top) > 4) out.push(k + ': a line ends on a dot in "' + (sp.parentElement!.parentElement!.textContent ?? '') + '"');
              }
              // prose in the UI sans; mono only for the paths and routes it names
              if (/mono/i.test(cs.fontFamily)) out.push(k + ': card set in mono');
              for (const st of Array.from(tip.querySelectorAll('.st'))) if (/mono/i.test(getComputedStyle(st).fontFamily)) out.push(k + ': "' + (st.textContent ?? '').slice(0, 30) + '" set in mono');
              for (const p of Array.from(tip.querySelectorAll('.path'))) if (!/mono/i.test(getComputedStyle(p).fontFamily)) out.push(k + ': its path is not in mono');
              // beside the tree, as wide as its longest name needs, within 280 to 380 px; under it, as wide as the tree, and on a phone with a Close of 44 px
              const below = tip.classList.contains('below');
              if (!below && (r.width < 279.5 || r.width > 380.5)) out.push(k + ': card ' + Math.round(r.width) + ' px wide');
              if (phone) { const x = tip.querySelector('.gb-x'), xr = x ? x.getBoundingClientRect() : null; if (!xr || xr.width < 43.5 || xr.height < 43.5) out.push(k + ': no Close of 44 px'); }
            };
            for (const [k, el] of things) {
              if (phone) { w.gw.hov = null; w.gw.pinned = k; w.growPaint(); } else w.gbHover(k, el);
              check(k);
            }
            if (phone) { w.gw.pinned = null; w.growPaint(); } else w.gbHover(null);
            return { cards, out };
          }, phone);
          expect(seen.cards, name + ' ' + width).toBeGreaterThan(8);
          expect(seen.out, name + ' ' + width).toEqual([]);
          await page.close();
        }
      }
    } finally { await browser.close(); }
  }, 240000);

  it('wraps a pinned card’s proof lanes inside its panel: each chip on one line, each note within its row, nothing past the panel’s edge, pinned and with Max pointed at', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const width of [1440, 1024]) {
        const page = await growPage(browser, server.url, folded('plotline-seats.jsonl'), width);
        await page.waitForTimeout(2500);
        // pin the leaf whose proof lane names the provider's sandbox key
        const sid = await page.evaluate(() => {
          const w = (0, eval)('({ gw, growPaint })'), B = w.gw.B;
          const x = w.gw.state.scenarios.find((q: { id: string; realKey: string | null }) => q.realKey && /STRIPE_/.test(q.realKey) && B.leaf[q.id] && !B.leaf[q.id].classList.contains('gone'));
          w.gw.pinned = 's:' + x.id; w.growPaint(); return x.id as string;
        });
        const fit = () => page.evaluate(() => {
          const out: string[] = [], lanes = Array.from(document.querySelectorAll('.gw-ln')).filter((e) => (e as HTMLElement).offsetParent !== null);
          for (const ln of lanes) {
            const pan = ln.closest('aside, .gb-tip, section')!.getBoundingClientRect();
            for (const c of Array.from(ln.children)) { const r = c.getBoundingClientRect(); if (r.right > pan.right + .5 || r.left < pan.left - .5) out.push('"' + (c.textContent ?? '').slice(0, 30) + '" runs past its panel by ' + Math.round(Math.max(r.right - pan.right, pan.left - r.left))); }
            for (const chip of Array.from(ln.querySelectorAll('.gw-chip'))) { const rg = document.createRange(); rg.selectNodeContents(chip); const lines = new Set(Array.from(rg.getClientRects()).filter((q) => q.width > .5).map((q) => Math.round(q.top))).size; if (lines !== 1) out.push('chip "' + chip.textContent + '" on ' + lines + ' lines'); }
            for (const n of Array.from(ln.querySelectorAll('.note')) as HTMLElement[]) { if (n.scrollWidth > n.clientWidth) out.push('note "' + (n.textContent ?? '').slice(0, 30) + '" scrolls by ' + (n.scrollWidth - n.clientWidth)); if (n.getBoundingClientRect().right > pan.right + .5) out.push('note past the panel'); }
          }
          return { n: lanes.length, out, stripe: lanes.some((l) => /STRIPE_/.test(l.textContent ?? '')) };
        });
        const pinned = await fit();
        expect(pinned.n, width + 'px ' + sid).toBeGreaterThan(0);
        expect(pinned.stripe, width + 'px').toBe(true);
        expect(pinned.out, width + 'px pinned').toEqual([]);
        // and with Max pointed at while it is pinned
        await page.getByTestId('grow-mode-max').hover();
        await page.waitForTimeout(400);
        const locked = await fit();
        expect(locked.n, width + 'px').toBeGreaterThan(0);
        expect(locked.out, width + 'px pinned, Max pointed at').toEqual([]);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 60000);

  it('gives each leaf on a phone a target of 44 px, takes a tap to the nearest leaf, and closes its card with a Close of 44 px or a tap outside it', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [file, name] of recorded) {
        const page = await growPage(browser, server.url, folded(file), 390, true);
        await page.waitForTimeout(2500);
        await page.evaluate(() => { const t = document.querySelector('[data-testid="grow"] svg.gb')!; window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY - 20); });
        await page.waitForTimeout(200);
        const leaves = await page.evaluate(() => {
          const w = (0, eval)('({ gw })'), B = w.gw.B;
          return ([...Object.values(B.leaf), ...Object.values(B.bud)] as Element[]).filter((e) => !e.classList.contains('gone') && !e.classList.contains('cut') && e.getBoundingClientRect().width).map((e) => {
            const c = e.querySelector('.hitp') as SVGCircleElement | null, m = c ? c.getScreenCTM()! : null, b = c ? c.getBoundingClientRect() : null;
            return { k: e.getAttribute('data-k')!, d: c && m ? 2 * c.r.baseVal.value * Math.hypot(m.a, m.b) : 0, x: b ? b.left + b.width / 2 : 0, y: b ? b.top + b.height / 2 : 0 };
          });
        });
        expect(leaves.length, name).toBeGreaterThan(3);
        for (const l of leaves) expect(l.d, name + ' ' + l.k).toBeGreaterThanOrEqual(43.5);
        const pinned = () => page.evaluate(() => (0, eval)('gw').pinned as string | null);
        // a tap, and what it pinned. On a busy machine the browser can take a stalled tap for a long press and send no click, so a
        // tap that pinned nothing at all is made once more; one that pinned the wrong thing fails.
        const tap = async (x: number, y: number, k: string, message: string) => {
          for (const last of [false, true]) {
            await page.touchscreen.tap(x, y);
            try { await expect.poll(pinned, { message, timeout: 2000, interval: 30 }).toBe(k); return; } catch (error) { if (last || (await pinned()) !== null) throw error; }
          }
        };
        const unpin = () => page.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = null; w.gw.hov = null; w.growPaint(); });
        // what a tap there should find: the leaf nearest it, within its 22 px; nothing, if a name or a knot is on top
        const want = (x: number, y: number) => page.evaluate(([x, y]) => {
          const t = document.elementFromPoint(x, y), k = t && t.closest('[data-k]'), B = (0, eval)('gw').B;
          if (!t || !t.closest('svg.gb') || (k && !k.classList.contains('gb-lf') && !k.classList.contains('pad'))) return null;
          const d = ([...Object.values(B.leaf), ...Object.values(B.bud)] as Element[]).filter((e) => !e.classList.contains('gone') && !e.classList.contains('cut')).map((e) => {
            const b = e.querySelector('.hitp')!.getBoundingClientRect(); return [Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y), e.getAttribute('data-k')!] as const;
          }).filter((q) => q[0] <= 21).sort((a, b) => a[0] - b[0]);
          return d.length && (d.length === 1 || d[1]![0] - d[0]![0] > 3) ? d[0]![1] : null;
        }, [x, y] as const);
        let taps = 0;
        for (const l of leaves) for (const [dx, dy] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]] as const) {
          const k = await want(l.x + dx, l.y + dy);
          if (!k) continue;
          await tap(l.x + dx, l.y + dy, k, name + ': tap at ' + l.k + ' +' + dx + ',' + dy);
          taps++;
          await unpin();
        }
        expect(taps, name).toBeGreaterThan(leaves.length);
        // the card a tap opens closes with its own Close of 44 px, or with a tap anywhere outside it
        const l = leaves.find((q) => q.k.startsWith('s:'))!;
        await tap(l.x, l.y, l.k, name);
        const x = (await page.locator('.gb-tip .gb-x').boundingBox())!;
        expect(Math.min(x.width, x.height), name).toBeGreaterThanOrEqual(44);
        await page.locator('.gb-tip .gb-x').tap();
        await expect.poll(pinned, { message: name, timeout: 2000, interval: 30 }).toBe(null);
        expect(await page.locator('.gb-tip').isHidden(), name).toBe(true);
        await page.evaluate(() => { const t = document.querySelector('[data-testid="grow"] svg.gb')!; window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY - 20); });
        await tap(l.x, l.y, l.k, name);
        await page.getByTestId('grow-caption').tap();
        await expect.poll(pinned, { message: name, timeout: 2000, interval: 30 }).toBe(null);
        expect(await page.locator('.gb-tip').isHidden(), name).toBe(true);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 180000);

  it('fits the header’s time and button in its column at every width, with no dot left at a line’s end, and says <0.1 s for a step under 100 ms', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [file, name] of recorded) {
        const state = folded(file);
        for (const width of [1440, 1024, 768, 390]) {
          const page = await growPage(browser, server.url, state, width, width < 480);
          const seen = await page.evaluate(() => {
            const g = document.querySelector('[data-testid="grow"]')!.getBoundingClientRect(), meta = document.querySelector('.gw-head > .gw-meta')!, out: string[] = [];
            const walk = document.createTreeWalker(meta, NodeFilter.SHOW_TEXT);
            for (let n = walk.nextNode(); n; n = walk.nextNode()) {
              if (!(n.textContent ?? '').trim() || n.parentElement!.closest('.sp')) continue;
              const rg = document.createRange(); rg.selectNodeContents(n);
              for (const q of Array.from(rg.getClientRects())) if (q.width > .5 && (q.right > g.right + .5 || q.left < g.left - .5)) out.push('"' + n.textContent + '" runs out of the column');
            }
            for (const b of Array.from(meta.querySelectorAll('button'))) { const r = b.getBoundingClientRect(); if (r.right > g.right + .5) out.push('the button runs out of the column'); }
            for (const sp of Array.from(meta.querySelectorAll('.gw-sl .sp'))) { const t = sp.nextElementSibling, a = sp.getBoundingClientRect(), b = t ? t.getClientRects()[0] : null; if (b && Math.abs(a.top - b.top) > 4) out.push('a line ends on a dot'); }
            const steps = Array.from(document.querySelectorAll('.ph > span')).map((e) => e.textContent ?? '');
            return { out, steps, fmt: [(0, eval)('gwStep')(40), (0, eval)('gwStep')(99), (0, eval)('gwStep')(100), (0, eval)('gwStep')(7300)] };
          });
          expect(seen.out, name + ' ' + width).toEqual([]);
          expect(seen.steps.some((t) => /^0\.0 s$/.test(t)), name + ' ' + width + ': ' + seen.steps.join(', ')).toBe(false);
          expect(seen.fmt).toEqual(['<0.1 s', '<0.1 s', '0.1 s', '7.3 s']);
          await page.close();
        }
      }
    } finally { await browser.close(); }
  }, 120000);

  it('keeps the modes’ counts in a block of their own under the key, says In all in both tables, and keys the shoot, its count and the graft bud', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      const state = folded('tracegrove-max.jsonl');
      const page = await growPage(browser, server.url, state, 1440);
      await page.waitForTimeout(2500);
      await explain(page);
      const key = await page.evaluate(() => {
        const lg = document.querySelector('.gw-legend')!, rows = Array.from(lg.querySelectorAll(':scope > .gw-lg')), cmp = lg.querySelector(':scope > .gw-lgcmp');
        const last = rows.at(-1)!.getBoundingClientRect(), c = cmp ? cmp.getBoundingClientRect() : null, first = rows[0]!.getBoundingClientRect();
        return {
          head: cmp ? cmp.querySelector('h4')?.textContent : null, gap: c ? c.top - last.bottom : -1, left: c ? c.left - first.left : -1,
          inGrid: rows.some((r) => r.querySelector('table')), total: cmp ? Array.from(cmp.querySelectorAll('tr')).at(-1)!.querySelector('th, td')!.textContent : null,
          items: Array.from(lg.querySelectorAll('.gw-li')).map((e) => e.lastElementChild!.textContent),
        };
      });
      expect(key.head).toBe('What each mode proves');
      expect(key.inGrid).toBe(false);
      expect(key.gap).toBeGreaterThanOrEqual(16);
      expect(Math.abs(key.left)).toBeLessThanOrEqual(1);
      expect(key.total).toBe('In all');
      expect(key.items).toEqual(expect.arrayContaining(['a shoot: part checks', 'more checks on a shoot than it has leaves', 'a graft bud: an existing flow']));
      // the panel's table before a choice is the same table, its total named the same
      await page.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.state.modeBy = null; w.gw.state.asked = true; w.gw.pinned = null; w.growPaint(); });
      const ins = await page.evaluate(() => { const i = document.querySelector('[data-testid="grow-inspector"]')!; return { h: i.querySelector('h3')?.textContent, total: Array.from(i.querySelectorAll('tr')).at(-1)!.querySelector('th, td')!.textContent, first: i.querySelector('thead th, tr th')!.textContent }; });
      expect(ins).toEqual({ h: 'What each mode proves', total: 'In all', first: 'Scenarios' });
      await page.close();
      // a mode that cut a shoot keys the scar it leaves, when the tree shows one
      // (here Minimum was chosen before any shoot grew, so nothing was cut: the tree shows no scar and the key names none;
      // a shoot that really grew and was then cut is keyed in the next test)
      const pl = await growPage(browser, server.url, folded('plotline-seats.jsonl'), 1440);
      await pl.waitForTimeout(2500);
      await explain(pl);
      const scar = await pl.evaluate(() => ({ shown: Array.from(document.querySelectorAll('svg.gb .shscar')).some((e) => (e as HTMLElement).style.display !== 'none' && e.getBoundingClientRect().width > 0), keyed: Array.from(document.querySelectorAll('.gw-legend .gw-li')).some((e) => e.textContent === 'where a shoot was cut') }));
      expect(scar.shown).toBe(false);
      expect(scar.keyed).toBe(scar.shown);
      await pl.close();
    } finally { await browser.close(); }
  }, 90000);

  it('keys where a shoot was cut once a chosen mode has really cut shoots that grew, and only then', async () => {
    const { dir, state } = await grownBushy();
    withMax(state);
    // Max chosen, and grown; then Min chosen after it: the shoots Max grew are really cut, and heal beside their knots
    const max = { ...state, asked: false, modeBy: 'you' as const, mode: 'max' as const }, min = { ...max, mode: 'min' as const };
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    const scars = () => ({ shown: Array.from(document.querySelectorAll('svg.gb .shscar')).some((e) => (e as HTMLElement).style.display !== 'none' && e.getBoundingClientRect().width > 0), keyed: Array.from(document.querySelectorAll('.gw-legend .gw-li')).some((e) => e.textContent === 'where a shoot was cut') });
    try {
      const page = await treePage(browser, server.url, max, { width: 1440 });
      await settled(page);
      await explain(page);
      // grown in Max, nothing is cut yet: no scar, and none keyed
      const grown = await page.evaluate(scars);
      expect(grown.shown).toBe(false);
      expect(grown.keyed).toBe(grown.shown);
      await paintState(page, min);
      await settled(page);
      await explain(page);
      const cut = await page.evaluate(scars);
      expect(cut.shown).toBe(true);
      expect(cut.keyed).toBe(true);
      expect(cut.keyed).toBe(cut.shown);
      // drawn as the tree lays it: a callus on the bark beside a knot's boss, never the same picture as the row's other mark
      const sw = await page.evaluate(() => {
        const li = Array.from(document.querySelectorAll('.gw-legend [aria-label="Pruned"] .gw-li'));
        const look = (e: Element | undefined) => { const s = e?.querySelector('.gw-sw'); return s ? { cal: !!s.querySelector('.cal'), cres: !!s.querySelector('.cres'), boss: !!s.querySelector('.k1'), cf: !!s.querySelector('.cf'), html: s.innerHTML } : null; };
        return { scar: look(li.find((e) => e.textContent === 'where a shoot was cut')), others: li.filter((e) => e.textContent !== 'where a shoot was cut').map(look) };
      });
      expect(sw.scar && { cal: sw.scar.cal, cres: sw.scar.cres, boss: sw.scar.boss, cf: sw.scar.cf }).toEqual({ cal: true, cres: true, boss: true, cf: false });
      expect(sw.others.length).toBeGreaterThan(0);
      for (const o of sw.others) { expect(o?.boss).toBe(false); expect(o?.html).not.toBe(sw.scar!.html); }
      await page.close();
    } finally { await browser.close(); }
  }, 90000);
});
