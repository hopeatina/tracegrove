/** What the Grow tests share: small repositories to grow, recorded grows, and the measurements the page's tests take in a
 *  real browser. The page's tests are spread over tests/growPage*.test.ts so they can run side by side. */
import { afterEach, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { grow } from '../../src/authoring/grow.ts';
import { applyGrow, freshGrow, growView, type GrowEvent } from '../../src/authoring/growState.ts';
import { type UiServer } from '../../src/authoring/ui.ts';

/** Opens "Explain the drawing", the closed details that holds the full legend, and waits for the legend it paints. */
export async function explain(page: Page) {
  const how = page.locator('[data-testid="grow"] details.gw-howto');
  if (!(await how.evaluate((d) => (d as HTMLDetailsElement).open))) await how.locator(':scope > summary').click();
  await page.locator('[data-testid="grow"] .gw-legend').first().waitFor();
}

export const temps: string[] = [];

export const servers: UiServer[] = [];

export const path0 = process.env.PATH;

afterEach(async () => {
  process.env.PATH = path0;
  for (const s of servers.splice(0)) await s.close();
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

export const temp = () => { const dir = mkdtempSync(join(tmpdir(), 'tracegrove-grow-')); temps.push(dir); return dir; };

export const git = (dir: string, ...args: string[]) => execFileSync('git', ['-C', dir, '-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { stdio: 'pipe' }).toString();

export const write = (dir: string, file: string, text: string) => { mkdirSync(join(dir, file, '..'), { recursive: true }); writeFileSync(join(dir, file), text); };

/** A small node app on main, and a branch that adds a refund route calling Stripe plus a spec in the commit. */
export function repo(): string {
  const dir = temp();
  git(dir, 'init', '-q', '-b', 'main');
  write(dir, 'package.json', JSON.stringify({ name: 'shop', bin: { shop: 'cli.mjs' } }));
  write(dir, 'app.mjs', "import http from 'node:http';\nexport const server = http.createServer((req, res) => {\n  const url = new URL(req.url, 'http://x');\n  if (req.method === 'GET' && url.pathname === '/orders') return res.end('[]');\n  res.end();\n});\n");
  git(dir, 'add', '-A'); git(dir, 'commit', '-qm', 'init');
  git(dir, 'checkout', '-qb', 'refunds');
  write(dir, 'app.mjs', "import http from 'node:http';\nimport Stripe from 'stripe';\nconst stripe = new Stripe(process.env.STRIPE_KEY);\nexport const server = http.createServer(async (req, res) => {\n  const url = new URL(req.url, 'http://x');\n  if (req.method === 'GET' && url.pathname === '/orders') return res.end('[]');\n  if (req.method === 'POST' && url.pathname === '/refunds') { await stripe.refunds.create({ charge: 'ch_1' }); res.statusCode = 201; return res.end('{}'); }\n  res.end();\n});\n");
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'Add refunds\n\n## Acceptance criteria\n- [ ] A customer can refund an order with POST /refunds\n- [ ] Refunds send the charge to Stripe\n- [ ] Partial refunds are rejected');
  return dir;
}

/** Five routes in five files, so five journeys, with 25, 25, 25, 20 and 5 changed lines in their handlers, and no spec. */
export function fiveRoutes(): string {
  const dir = temp();
  git(dir, 'init', '-q', '-b', 'main');
  write(dir, 'package.json', JSON.stringify({ name: 'shop' }));
  write(dir, 'server.mjs', "import express from 'express';\nexport const app = express();\n");
  git(dir, 'add', '-A'); git(dir, 'commit', '-qm', 'init');
  git(dir, 'checkout', '-qb', 'five');
  for (const [name, size] of [['alpha', 25], ['beta', 25], ['gamma', 25], ['delta', 20], ['tiny', 5]] as const) {
    const body = Array.from({ length: size }, (_, i) => `  const v${i} = ${i};`).join('\n');
    write(dir, `routes/${name}.mjs`, `import { app } from '../server.mjs';\napp.post('/${name}', (req, res) => {\n${body}\n  res.json({});\n});\n`);
  }
  git(dir, 'add', '-A'); git(dir, 'commit', '-qm', 'Five routes');
  return dir;
}

/** A `claude` on PATH that answers every trace with these units. */
export function fakeClaude(units: unknown[]): void {
  const bin = temp();
  const answer = JSON.stringify({ units });
  write(bin, 'claude', `#!/bin/sh\necho '${JSON.stringify({ type: 'result', result: answer }).replaceAll("'", "'\\''")}'\n`);
  chmodSync(join(bin, 'claude'), 0o755);
  process.env.PATH = `${bin}${delimiter}${path0}`;
}

/** Every criterion the change links to a unit is carried by a scenario in the minimum. */
export function minimumAnswersSpec(state: Awaited<ReturnType<typeof grow>>['state']): void {
  const linked = Object.entries(state.linked).filter(([, l]) => l.length).map(([id]) => id);
  for (const id of linked) expect([id, state.scenarios.some((x) => x.mode === 'min' && x.criteria.includes(id))]).toEqual([id, true]);
}

/** A grown change with one scenario failed at a step, and one titled by the route it is sent through. */
export async function grownWithFailure() {
  const dir = repo();
  const { state } = await grow({ dir, branch: 'refunds', base: 'main', mode: 'min', prove: false, gh: false, agent: { off: true }, save: false });
  const onJourney = state.scenarios.filter((x) => x.mode === 'min' && x.journey && x.proves);
  const failed = onJourney.find((x) => x.polarity === 'guard' || x.polarity === 'failure') ?? onJourney[0]!;
  const routed = onJourney.find((x) => x.id !== failed.id)!;
  routed.title = 'POST /refunds: A partial refund is turned away';
  const why = 'only the refund is sent to Stripe: expected 1 call, got 2';
  applyGrow(state, { v: 'tracegrove.discovery-event/v1', seq: state.last + 1, ms: state.ms, kind: 'scenario.failed', scenario: failed.id, took: 12, run: null, why } as GrowEvent);
  return { dir, state, failed, routed, why };
}

/** Every card or row body on the page that states what the failed scenario claims: it must say where it broke first, and
 *  put the claim as the thing being checked, never as a bare pass claim. */
export const claims = (proves: string) => Array.from(document.querySelectorAll('[data-testid="grow"] .gw-ins, [data-testid="grow"] .gb-olin, [data-testid="grow"] .gw-olcard'))
  .filter((el) => (el as HTMLElement).offsetParent !== null && (el.textContent ?? '').includes(proves))
  .map((el) => { const t = el.textContent ?? ''; const at = t.indexOf(proves); return { broke: t.indexOf('Broke at'), at, before: t.slice(Math.max(0, at - 'What it checks'.length), at) }; });

/** Opens the Grow page on a folded state, at a width, optionally as a phone that cannot hover. */
export async function growPage(browser: Awaited<ReturnType<typeof chromium.launch>>, url: string, state: unknown, width: number, touch = false) {
  const page = await browser.newPage({ viewport: { width, height: 1000 }, hasTouch: touch, isMobile: touch });
  if (process.env.TG_THROTTLE) { const cdp = await page.context().newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.TG_THROTTLE) }); }
  await page.goto(url);
  await page.getByRole('button', { name: 'Discover', exact: true }).first().click();
  await page.getByTestId('grow').waitFor();
  await page.evaluate(({ s, v }) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.state = s; w.gw.view = v; w.gw.saved = Date.now(); w.gw.tree = 'grove'; w.growPaint(); }, { s: state, v: growView(state as never) });
  await page.locator('[data-testid="grow"] svg.gb[role=group]').waitFor();
  return page;
}

/** The ground under the tree, read from the drawn page: the pot's widest edge, each service root's names, the unused store's
 *  stub and tag, the seal's lines, and the nebari and soil from the layout. */
export const ground = () => {
  const w = (0, eval)('({ gw })'); const L = w.gw.B.L;
  const svg = document.querySelector('[data-testid="grow"] svg.gb[role=group]')!;
  const box = (el: Element) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, w: r.width }; };
  const lip = box(svg.querySelector('.lip')!), foot = box(svg.querySelector('.pots .pot-ft')!);
  const ext = Array.from(svg.querySelectorAll('.rt.dep.ext')).map((g) => ({ wood: box(g.querySelector('.w')!), names: Array.from(g.querySelectorAll('.rlbl:not(.nt)')).map((t) => ({ text: t.textContent, ...box(t) })),
    stops: Array.from(g.querySelectorAll('.rlbl.nt')).map((t) => ({ text: t.textContent, ...box(t) })), end: g.querySelector('.tailend') ? box(g.querySelector('.tailend')!) : null }));
  const lg = svg.querySelector('.rt.loose');
  const loose = lg ? { tags: Array.from(lg.querySelectorAll('.rlbl')).map((t) => ({ text: t.textContent, lines: t.querySelectorAll('tspan[dy], tspan[y]').length, ...box(t) })), rect: box(lg.querySelector('.tag')!),
    dash: getComputedStyle(lg.querySelector('.tag')!).strokeDasharray, stake: box(lg.querySelector('.stake')!), cut: box(lg.querySelector('.rcut')!) } : null;
  const seal = Array.from(svg.querySelectorAll('.seal .sm')).map((t) => ({ text: t.textContent ?? '', len: (t as SVGTextElement).getComputedTextLength() }));
  const room = Number(svg.querySelector('.seal')?.getAttribute('data-room'));
  // the soil line, and where a store root that no journey uses lies against it
  const half = (T: { tp: number[][]; tw: number[] }) => { let k = 0; while (k < T.tp.length - 1 && T.tp[k]![1]! > -8) k++; return T.tw[k]! / 2; };
  const nebari = L.roots.filter((r: { id: string | null }) => !r.id).map((r: { tree: number; pts: number[][]; w: number[] }) => ({ tree: r.tree, G: 2 * half(L.trees[r.tree]), X: L.xs[r.tree], start: Math.max(...r.w.slice(0, 4)), tip: r.w.at(-1), reach: Math.abs(r.pts.at(-1)![0]! - L.xs[r.tree]), half: L.potL / 2 }));
  // each trunk's foot, where it shows above the soil and its roots: how far it flares at the soil against one caliper up,
  // and one caliper up against two calipers up, its girth there against the trunk's height, and its caliper against the pot
  const trunk = L.trees.map((T: { tp: number[][]; tw: number[]; D: number; Ht: number }, i: number) => {
    const up = (y: number) => { let k = 0; while (k < T.tp.length - 1 && T.tp[k]![1]! > -y) k++; return T.tw[k]!; }, soil = -L.sy(L.xs[i]);
    return { soil: up(soil) / up(soil + T.D), flare: up(soil + T.D) / up(soil + 2 * T.D), foot: up(soil + T.D), Ht: T.Ht, cal: up(T.D), D: T.D, potL: L.potL, lone: !!L.lone };
  });
  const lr = L.roots.find((r: { loose: boolean }) => r.loose);
  const sunk = lr ? lr.pts.slice(0, Math.floor(lr.pts.length * .7)).map((p: number[]) => p[1]! - L.sy(p[0]!)) : [];
  // the unused store's root in the layout's units: where it leaves, how far past the foot its cut end lies, how much of it
  // stands above the soil, and the cut face and stake as drawn
  const root = lr ? (() => {
    const n = lr.pts.length, X = L.xs[lr.tree], hb = half(L.trees[lr.tree]), e = lr.pts[n - 1], face = lg!.querySelector('.rcut')!;
    const shows = lr.pts.slice(0, Math.floor(n * .7)).map((p: number[], i: number) => (L.sy(p[0]!) + .7 - (p[1]! - lr.w[i] / 2)) / lr.w[i]);
    return { start: Math.abs(lr.pts[0][0] - X) / hb, past: (Math.abs(e[0] - X) - hb) / L.kpx, shows: Math.min(...shows), endTop: e[1] - lr.w[n - 1] / 2 - L.sy(e[0]),
      face: [Number(face.getAttribute('cx')) - e[0], Number(face.getAttribute('cy')) - e[1]], faceBox: box(face), op: Number(getComputedStyle(lg!.querySelector('.w')!).opacity) };
  })() : null;
  // the pot: its lip a deeper rim of lighter clay than the body with a highlight along its top, its walls leaning in to the foot
  const body = svg.querySelector('.pot-b') as SVGPathElement, lipB = svg.querySelector('.lip-b')!, pt = (svg as SVGSVGElement).createSVGPoint();
  const across = (y: number) => { let a = Infinity, b = -Infinity; for (let x = L.potC - L.potL / 2 - 4; x <= L.potC + L.potL / 2 + 4; x += .25) { pt.x = x; pt.y = y; if (body.isPointInFill(pt)) { a = Math.min(a, x); b = Math.max(b, x); } } return b - a; };
  const stopOf = (fill: string) => getComputedStyle(svg.querySelector(fill.replace(/^url\("?|"?\)$/g, '') + ' stop:nth-child(2)')!).stopColor;
  const pot = { lipH: Number(lipB.getAttribute('height')), over: (box(body).l - box(lipB).l), taper: across(L.D - 1) / across(3), lipStop: stopOf(lipB.getAttribute('fill')!), bodyStop: stopOf(body.getAttribute('fill')!),
    hi: Number(getComputedStyle(svg.querySelector('.lip-hi')!).opacity), body: box(body), sealBox: svg.querySelector('.seal') ? box(svg.querySelector('.seal')!) : null, sealOp: svg.querySelector('.seal') ? Number(getComputedStyle(svg.querySelector('.seal')!).opacity) : 0 };
  return { lip, foot, ext, loose, seal, room, nebari, trunk, sunk, root, pot, moss: svg.querySelectorAll('.mc, .moss').length, trees: L.trees.length };
};

/** A foot a bonsai grower would keep: four to six radial surface roots per tree, each leaving the trunk three tenths
 *  to forty-five hundredths of its girth thick and thinning to a hair, out to six to nine tenths of the pot's half-length (five
 *  at most, as before);
 *  the trunk at the soil flared to about one and a half times its width one caliper up, and that foot, where it shows one
 *  caliper above the soil, about one and a half times its width a caliper higher, and at least a ninth of the trunk's height
 *  thick there, so it never reads as a pole; and its caliper at least an eighth of the pot. */
export const footOk = (g: { trees: number; nebari: Array<{ tree: number; G: number; start: number; tip: number; reach: number; half: number }>; trunk: Array<{ soil: number; flare: number; foot: number; Ht: number; cal: number; D: number; potL: number; lone: boolean }> }, at: string) => {
  for (let i = 0; i < g.trees; i++) { const n = g.nebari.filter((q) => q.tree === i).length; expect(n, at).toBeGreaterThanOrEqual(4); expect(n, at).toBeLessThanOrEqual(5); }
  for (const q of g.nebari) {
    expect(q.start / q.G, at + ' root start').toBeGreaterThanOrEqual(.3);
    expect(q.start / q.G, at + ' root start').toBeLessThanOrEqual(.45);
    expect(q.tip, at).toBeLessThan(1.5);
    expect(q.tip / q.G, at + ' root tip').toBeLessThanOrEqual(.12);
    expect((q.reach - q.G / 2) / q.G, at).toBeLessThanOrEqual(1.6);
    expect(q.reach / q.half, at + ' root reach').toBeGreaterThanOrEqual(.6);
    expect(q.reach / q.half, at + ' root reach').toBeLessThanOrEqual(.9);
  }
  for (const t of g.trunk) {
    expect(t.soil, at + ' flare at the soil (Tw(soil) / Tw(soil + one caliper))').toBeGreaterThanOrEqual(1.4);
    expect(t.soil, at + ' flare at the soil (Tw(soil) / Tw(soil + one caliper))').toBeLessThanOrEqual(1.6);
    expect(t.flare, at + ' flare').toBeGreaterThanOrEqual(1.4);
    expect(t.flare, at + ' flare').toBeLessThanOrEqual(1.6);
    expect(t.Ht / t.foot, at + ' slender').toBeLessThanOrEqual(9);
    if (t.lone) continue;
    expect(t.cal / t.potL, at + ' caliper').toBeGreaterThanOrEqual(.12);
    expect(t.D / t.potL, at + ' trunk').toBeGreaterThanOrEqual(.12);
  }
};

/** A grow folded from a recorded discovery log: plotline-billing (two journeys, one scenario failed, Minimum) and tracegrove
 *  itself (two journeys through twelve parts, Max, nothing run yet). */
export const folded = (name: string) => {
  const s = freshGrow();
  for (const line of readFileSync(join(import.meta.dirname, '../fixtures', 'grow-logs', name), 'utf8').split('\n')) if (line.trim()) applyGrow(s, JSON.parse(line) as GrowEvent);
  return s;
};

export const recorded = [['plotline-seats.jsonl', 'plotline'], ['tracegrove-max.jsonl', 'tracegrove']] as const;

/** The tree's foliage measured as drawn: every leaf, its twig and its cushion, from the SVG's own geometry. */
export const foliage = () => {
  const w = (0, eval)('({ gw, GB_PET })');
  const B = w.gw.B, PET: number = w.GB_PET;
  const scr = (el: any, x: number, y: number) => new DOMPoint(x, y).matrixTransform(el.getScreenCTM());
  const usr = (el: any, q: DOMPoint) => q.matrixTransform(el.getScreenCTM().inverse());
  const on = (el: any) => !!el && el.getScreenCTM() !== null && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
  const lum = (c: string) => { const n = (c.match(/[\d.]+/g) ?? []).map(Number); const [r, g, b] = c.startsWith('color(') ? n.slice(0, 3) : n.slice(0, 3).map((v) => v / 255); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
  const segD = (a: number[], b: number[], c: number[], d: number[]) => {
    const pd = (p: number[], s: number[], e: number[]) => { const vx = e[0]! - s[0]!, vy = e[1]! - s[1]!, t = Math.max(0, Math.min(1, ((p[0]! - s[0]!) * vx + (p[1]! - s[1]!) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(p[0]! - s[0]! - vx * t, p[1]! - s[1]! - vy * t); };
    return Math.min(pd(a, c, d), pd(b, c, d), pd(c, a, b), pd(d, a, b));
  };
  const wood = Array.from(document.querySelectorAll('.gw-svg.gb path.w, .gw-svg.gb path.tw:not(.lt)')).filter((e: any) => e.getScreenCTM());
  const out = { leaves: 0, hung: 0, bad: [] as string[], cush: [] as { tree: string; pid: string; crown: boolean; role: string; n: number; a: number; h: number }[], pads: [] as { tree: string; pid: string; h: number; PW: number; L: number; n: number; tier: number }[] };
  // each pad's height on its trunk (the crown's at the top), and the tier that sets its width: 1 at the lowest branch, .7 at
  // the apex
  const hOf = (P: any) => (P.crown ? 1 : P.b.h);
  for (const pid in B.pad) {
    const P = B.pad[pid], tree = P.el.closest('svg')?.id ?? '', mine = Object.values(B.pad).filter((Q: any) => Q.tree === P.tree) as any[];
    const lo = Math.min(...mine.map(hOf)), n = P.geo.cs.reduce((a: number, c: any) => a + c.ids.length, 0);
    out.pads.push({ tree: tree + ':' + P.tree, pid, h: hOf(P), PW: P.geo.PW, L: P.geo.L, n, tier: mine.length > 1 ? 1 - 0.3 * (hOf(P) - lo) / ((1 - lo) || 1) : 1 });
  }
  const bad = (pid: string, what: string, v?: unknown) => out.bad.push(pid + ': ' + what + (v === undefined ? '' : ' ' + JSON.stringify(v)));
  for (const pid in B.pad) {
    const P = B.pad[pid], g = P.geo, L: number = g.L, W: number = g.W, kept: [string, number[]][] = [];
    g.cs.forEach((c: any, k: number) => {
      if (c.role === 'shoulder' && !c.ids.length) bad(pid, 'a shoulder with no guard', k);
      if (c.ids.length && L > 0.55 * c.a) bad(pid, 'leaf longer than a quarter of its cushion', [L, c.a]);
      out.cush.push({ tree: (P.el.closest('svg')?.id ?? '') + ':' + P.tree, pid, crown: !!P.crown, role: c.role, n: c.ids.length, a: c.a, h: c.h });
    });
    for (const [id, sl] of g.slot as Map<string, number[]>) {
      const el = B.leaf[id]; if (!on(el) || el.classList.contains('gone')) continue;
      out.leaves++; kept.push([id, sl]);
      const lf = el.__inner, hang = !!sl[4], cu = P.cu[g.cOf.get(id)].el, fill = cu.querySelector('.pfill');
      if (hang) out.hung++;
      // the whole blade inside its own cushion, unless it hangs beneath
      if (!hang) for (const [x, y] of [[0, 0], [0.45 * L, 0], [-0.45 * L, 0], [0, 0.4 * W], [0, -0.4 * W], [0.25 * L, 0.3 * W], [0.25 * L, -0.3 * W], [-0.25 * L, 0.3 * W], [-0.25 * L, -0.3 * W]]) {
        if (!fill.isPointInFill(usr(fill, scr(lf, x!, y!)))) { bad(pid, 'blade outside its cushion', id); break; }
      }
      // the petiole ends on its twig, the twig starts inside a limb, and the leaf turns along it
      const tw = B.ltw?.[id]?.[0];
      if (!on(tw)) { bad(pid, 'no twig', id); continue; }
      const pts: number[][] = tw.__pts, end = pts[pts.length - 1]!, ft = usr(tw, scr(lf, -L / 2 - PET, 0));
      if (Math.hypot(ft.x - end[0]!, ft.y - end[1]!) > 1) bad(pid, 'petiole off its twig', [id, Math.hypot(ft.x - end[0]!, ft.y - end[1]!)]);
      const s0 = scr(tw, pts[0]![0]!, pts[0]![1]!);
      if (!wood.some((e: any) => e !== tw && e.isPointInFill(usr(e, s0)))) bad(pid, 'twig starts off the wood', id);
      const a = pts[pts.length - 2]!, ta = Math.atan2(end[1]! - a[1]!, end[0]! - a[0]!) * 180 / Math.PI, da = Math.abs((((ta - sl[2]!) % 360) + 540) % 360 - 180);
      if (da > 15) bad(pid, 'leaf turned off its twig', [id, da]);
      // a failure hangs beneath its cushion from a twig that shows, run out at least four pixels under the cushion's
      // underside, on a straight stem of ten pixels; where it has no room there it sits on the cushion's lower rim on a short
      // stem. A leaf on a cushion has its foot tucked in and its middle clear, so its state reads
      if (hang) {
        const seated = [[0, 0], [0.45 * L, 0], [-0.45 * L, 0]].some(([x, y]) => fill.isPointInFill(usr(fill, scr(lf, x!, y!))));
        if (seated) { const st = Math.hypot(end[0]! - pts[0]![0]!, end[1]! - pts[0]![1]!); if (st > 0.5 * g.Hc + 0.01) bad(pid, 'stem longer than half the crest', [id, st, g.Hc]); }
        else {
          const A = pts.reduce((a: number[], q, i) => (a.push(i ? a[i - 1]! + Math.hypot(q[0]! - pts[i - 1]![0]!, q[1]! - pts[i - 1]![1]!) : 0), a), []), d = A[A.length - 1]! - 10;
          let i = 1; while (i < A.length - 1 && A[i]! < d) i++;
          const f = Math.max(0, Math.min(1, (d - A[i - 1]!) / ((A[i]! - A[i - 1]!) || 1))), base = [pts[i - 1]![0]! + (pts[i]![0]! - pts[i - 1]![0]!) * f, pts[i - 1]![1]! + (pts[i]![1]! - pts[i - 1]![1]!) * f];
          const bb = fill.getBBox(), low = usr(tw, scr(fill, bb.x + bb.width / 2, bb.y + bb.height)), hw = (tw.__w[i] ?? 1) / 2;
          if (Math.hypot(end[0]! - base[0]!, end[1]! - base[1]!) < 9.5) bad(pid, 'hanging stem not straight', id);
          if (base[1]! - hw - low.y < 4 - 0.01) bad(pid, 'hanging twig closer than four pixels under its cushion', [id, base[1]! - hw - low.y]);
        }
      }
      else {
        const tf = B.tuft?.[id];
        if (!on(tf)) bad(pid, 'no tuft', id);
        else { if (!tf.isPointInFill(usr(tf, scr(lf, -L / 2 + 1, 0)))) bad(pid, 'foot not tucked in', id); if (tf.isPointInFill(usr(tf, scr(lf, 0.05 * L, 0)))) bad(pid, 'tuft over the blade', id); }
      }
    }
    // no two leaves touch
    const mid = (sl: number[]) => { const t = sl[2]! * Math.PI / 180, u = [Math.cos(t) * L / 2, Math.sin(t) * L / 2]; return [[sl[0]! - u[0]!, sl[1]! - u[1]!], [sl[0]! + u[0]!, sl[1]! + u[1]!]]; };
    for (let i = 0; i < kept.length; i++) for (let j = i + 1; j < kept.length; j++) {
      const A = mid(kept[i]![1]), C = mid(kept[j]![1]), d = segD(A[0]!, A[1]!, C[0]!, C[1]!);
      if (d < W) bad(pid, 'leaves overlap', [kept[i]![0], kept[j]![0], d]);
    }
    // opaque cushions; a crest stands clear of its shoulders with its wood between, and the shoulders are a step darker
    const els = P.cu.map((c: any) => c.el), cr = g.cs.findIndex((c: any) => c.role === 'crest'), shs = g.cs.map((c: any, k: number) => (c.role === 'shoulder' && on(els[k]) ? k : -1)).filter((k: number) => k >= 0);
    for (const k of [...shs, cr]) if (k >= 0 && on(els[k])) {
      if (+getComputedStyle(els[k].querySelector('.pfill')).fillOpacity < 0.92 || +getComputedStyle(els[k]).opacity < 1) bad(pid, 'cushion not opaque', k);
      for (const c of els[k].querySelectorAll('circle')) if (+getComputedStyle(c).fillOpacity < 0.92) { bad(pid, 'clump not opaque', k); break; }
    }
    if (cr >= 0 && on(els[cr]) && shs.length) {
      const cb = els[cr].querySelector('.pfill').getBBox(), top = Math.min(...shs.map((k: number) => els[k].querySelector('.pfill').getBBox().y));
      if (top - (cb.y + cb.height) < 10) bad(pid, 'tiers closer than 10', top - (cb.y + cb.height));
      const lc = lum(getComputedStyle(els[cr].querySelector('.pfill')).fill);
      for (const k of shs) if (lum(getComputedStyle(els[k].querySelector('.pfill')).fill) >= lc - 0.02) bad(pid, 'shoulder not darker than its crest', k);
    }
  }
  // and no leaf is hidden under another journey's pad
  for (const pid in B.pad) for (const [id, sl] of B.pad[pid].geo.slot as Map<string, number[]>) {
    const el = B.leaf[id], L: number = B.pad[pid].geo.L; if (!on(el) || el.classList.contains('gone')) continue;
    for (const qid in B.pad) if (qid !== pid) for (const c of B.pad[qid].cu) {
      const f = c.el.querySelector('.pfill'); if (!on(c.el)) continue;
      if ([[0, 0], [0.4 * L, 0], [-0.4 * L, 0]].some(([x, y]) => f.isPointInFill(usr(f, scr(el.__inner, x!, y!))))) bad(pid, 'leaf under the pad of ' + qid, [id, sl[4]]);
    }
  }
  return out;
};

/** Five journeys in Max, the first grown bushy (three happy paths, four guards, two failures) and the second failed at a step. */
export async function grownBushy() {
  const dir = fiveRoutes();
  const { state } = await grow({ dir, branch: 'five', base: 'main', mode: 'max', prove: false, gh: false, agent: { off: true }, save: false });
  const [j1, j2] = state.journeys;
  const mine = state.scenarios.filter((x) => x.journey === j1!.id);
  const grow1 = (pol: 'happy' | 'guard' | 'failure', n: number) => {
    const have = mine.filter((x) => x.polarity === pol), src = have[0] ?? mine[0]!;
    for (let i = have.length; i < n; i++) state.scenarios.push({ ...src, id: src.id + '-' + pol + i, title: src.title + ' ' + (i + 1), polarity: pol });
  };
  grow1('happy', 3); grow1('guard', 4); grow1('failure', 2);
  const failed = state.scenarios.find((x) => x.journey === j2!.id)!;
  applyGrow(state, { v: 'tracegrove.discovery-event/v1', seq: state.last + 1, ms: state.ms, kind: 'scenario.failed', scenario: failed.id, took: 12, run: null, why: 'only one row is written: expected 1, got 2' } as GrowEvent);
  return { dir, state };
}

/** The tree's form as drawn: which journey the crown holds, how its wood is sized and set, and how its leaves sit. */
export const form = () => {
  const w = (0, eval)('({ gw, gbHf, gbModel, gbOrderOf })'), B = w.gw.B, S = w.gw.state, hf: number = w.gbHf(B);
  const out = { bad: [] as string[], crown: '', head: '', failing: false, title: '', nL: 0, D: 0, Ht: 0, L: 0, h1: 0, lean: 0, sides: [0, 0], hung: 0, below: 0, over: [] as number[], halos: 0, stem: 0 };
  const bad = (what: string, v?: unknown) => out.bad.push(what + (v === undefined ? '' : ' ' + JSON.stringify(v)));
  const on = (el: any) => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
  // a colour as the page paints it, whatever space it was mixed in, and a token of the tree's own
  const ctx = document.createElement('canvas').getContext('2d')!, svg = document.querySelector('.gw-svg.gb')!;
  const rgb = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)); };
  const tok = (n: string) => getComputedStyle(svg).getPropertyValue(n).trim();
  const pads = Object.values(B.pad) as any[], crown = pads.find((P) => P.crown), T = B.L.trees[crown.tree], mine = pads.filter((P) => P.tree === crown.tree);
  // the crown holds the headline journey: the first in the tree's numbering that failed, else the first
  const fails = (jid: string) => S.scenarios.some((x: any) => x.journey === jid && S.run[x.id]?.st === 'fail');
  const order = w.gbOrderOf(w.gw.M || w.gbModel()) as { id: string; title: string }[], head = order.find((j) => fails(j.id)) ?? order[0]!;
  out.crown = crown.jid; out.head = head.id; out.failing = fails(head.id); out.title = head.title;
  if (S.journeys.some((j: { id: string }) => fails(j.id)) && !fails(crown.jid)) bad('a journey failed and the crown holds one that did not');
  // a scalene canopy: its crest at most three quarters across the widest cushion below it, and no pad wider than the one
  // below it (to 5%), the lowest the widest
  const crest = crown.geo.cs.find((c: any) => c.role === 'crest');
  const lowA = Math.max(0, ...mine.filter((P) => !P.crown).flatMap((P) => P.geo.cs.map((c: any) => c.a)));
  if (lowA && crest.a > 0.75 * lowA + 0.01) bad('the crown crest over three quarters of the widest cushion below it', [crest.a, lowA]);
  const lowPW = Math.max(0, ...mine.filter((P) => !P.crown).map((P) => P.geo.PW));
  if (lowPW && crown.geo.PW > 0.75 * lowPW + 0.01) bad('the crown over three quarters of the widest pad below it', [crown.geo.PW, lowPW]);
  const up = mine.slice().sort((a, b) => (a.crown ? 1 : a.b.h) - (b.crown ? 1 : b.b.h));
  for (let i = 1; i < up.length; i++) if (up[i].geo.PW > 1.05 * up[i - 1].geo.PW) bad('a pad wider than the one below it', [up[i].id, up[i].geo.PW, up[i - 1].id, up[i - 1].geo.PW]);
  // and cushion by cushion: no pad's widest cushion wider than the widest cushion of any pad below it
  const ca = (P: any) => Math.max(...P.geo.cs.map((c: any) => c.a));
  if (!B.L.narrow) for (let i = 1; i < up.length; i++) { const lo = Math.max(...up.slice(0, i).map(ca)); if (ca(up[i]) > lo + 0.01) bad('a cushion wider than any of a pad below it', [up[i].id, Math.round(2 * ca(up[i])), Math.round(2 * lo)]); }
  // the crown in tiers: its crest on its riser above its shoulders, and (beside a desktop tree; on a phone it stays one
  // crest) a crown of three or more leaves on its cushions carries one or two shoulders, each narrower than its crest
  // where they hold its happy paths
  const cshs = crown.geo.cs.filter((c: any) => c.role === 'shoulder'), mid = (c: any) => c.b - c.h / 2;
  for (const c of cshs) if (mid(crest) >= mid(c)) bad('the crown crest not above its shoulder', [mid(crest), mid(c)]);
  if (!B.L.narrow && crown.geo.cs.reduce((a: number, c: any) => a + c.ids.length, 0) >= 3) {
    if (cshs.length < 1 || cshs.length > 2) bad('a crown of three or more leaves with no tier', cshs.length);
    for (const c of cshs) if (c.lv.every((x: any) => x.polarity === 'happy') && c.a >= crest.a) bad('a crown shoulder as wide as its crest', [c.a, crest.a]);
  }
  // the wood sized from the data: the trunk's girth from the leaves the tree carries, and about twelve girths tall
  out.nL = mine.reduce((a, P) => a + P.leaves.length, 0); out.D = T.D; out.Ht = T.Ht;
  if (T.Ht < 12 * T.D - 0.01) bad('a squat trunk', [T.Ht, T.D]);
  // the first branch about a third of the way up, on the outside of the trunk's bend there
  const brs = mine.filter((P) => P.b && !P.b.back).map((P) => P.b).sort((a, b) => a.h - b.h), tp = T.tp as number[][];
  if (brs.length) {
    const b = brs[0], top = tp.findIndex((q) => -q[1]! >= T.Ht - 0.5), a0 = tp[0]!, a1 = tp[top < 0 ? tp.length - 1 : top]!, q = tp[b.k]!;
    const dev = q[0]! - (a0[0]! + (a1[0]! - a0[0]!) * (a0[1]! - q[1]!) / ((a0[1]! - a1[1]!) || 1));
    out.h1 = b.h;
    if (b.h < 0.25 || b.h > 0.42) bad('the first branch not about a third up', b.h);
    if (Math.sign(dev) !== b.dir) bad('the first branch on the inside of its bend', [dev, b.dir]);
  }
  // the apex back over the nebari: the crown's middle within a tenth of the trunk's height of the trunk's foot
  const foot = crown.rt.tp[0], cx = crown.o[0] + crest.x;
  out.lean = (cx - foot[0]) / T.Ht;
  if (Math.abs(out.lean) > 0.1) bad('the crown not over the nebari', out.lean);
  // a scalene canopy, foliage on both sides of the trunk, and every pad a journey's own leaves
  const xs = mine.filter((P) => on(P.el)).map((P) => [P.o[0] - P.geo.PW / 2, P.o[0] + P.geo.PW / 2]);
  out.sides = [cx - Math.min(...xs.map((x) => x[0]!)), Math.max(...xs.map((x) => x[1]!)) - cx];
  if (Math.min(...out.sides) / Math.max(...out.sides) > 0.92) bad('a symmetric canopy', out.sides);
  const sideOf = mine.filter((P) => !P.crown && on(P.el)).map((P) => Math.sign(P.o[0] - foot[0]));
  if (sideOf.length > 1 && !(sideOf.includes(1) && sideOf.includes(-1))) bad('a side of the tree left empty', sideOf);
  for (const P of mine) if (!P.leaves.length) bad('a pad with no leaf', P.jid);
  // leaves lead: about nineteen pixels long beside a desktop tree, never under eleven on a phone
  out.L = Math.min(...mine.map((P) => P.geo.L * hf));
  for (const P of mine) {
    const g = P.geo, L: number = g.L;
    for (const [id, sl] of g.slot as Map<string, number[]>) {
      const el = B.leaf[id]; if (!on(el) || el.classList.contains('gone')) continue;
      // the tufts at a leaf's foot are drawn behind it, so none covers a leaf
      const tf = B.tuft?.[id]; if (tf && !(tf.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) bad('a tuft drawn over its leaf', id);
      // a failed leaf carries a soft red halo at rest: as it shows over its cushion it reads red, never brown, and it is
      // softer than the leaf's own red, nearer the page
      if (el.classList.contains('fail') && !/pv-/.test(el.getAttribute('class') ?? '')) {
        const cs = getComputedStyle(el.querySelector('.halo')), so = +cs.strokeOpacity, h = rgb(cs.stroke), fol = rgb(tok('--fol')), pp = rgb(tok('--paper')), vm = rgb(tok('--verm'));
        const seen = h.map((v, i) => so * v + (1 - so) * fol[i]!), far = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
        out.halos++;
        if (+cs.opacity < 0.9 || cs.stroke === 'none' || parseFloat(cs.strokeWidth) < 2 || !(seen[0]! > seen[1]! + 50 && seen[0]! > seen[2]! + 50) || !(far(h, pp) < far(vm, pp))) bad('a failed leaf with no soft red halo', [id, cs.stroke, so, seen.map(Math.round)]);
      }
      if (!sl[4]) continue;
      // a failure on a short stem at thirty to forty-five degrees, out and down (along its branch, or away from the crown's
      // middle), its blade hanging just beneath the cushion's underside
      out.hung++;
      const pts = B.ltw[id][0].__pts as number[][], E = pts[pts.length - 1]!, S0 = pts[Math.max(0, pts.length - 7)]!, dx = E[0]! - S0[0]!, dy = E[1]! - S0[1]!, st = Math.hypot(dx, dy);
      const k = g.cOf.get(id), c = g.cs[k], mid = [P.o[0] + sl[0]!, P.o[1] + sl[1]!], th = Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI;
      if (th < 30 - 0.01 || th > 45 + 0.01) bad('a stem not at thirty to forty-five degrees, out and down', [id, th]);
      if (Math.sign(dx) !== (P.b ? P.b.dir : Math.sign(mid[0]! - (P.o[0] + c.x)))) bad('a stem leaning in', id);
      const fill = P.cu[k].el.querySelector('.pfill'), u = [Math.cos(sl[2]! * Math.PI / 180), Math.sin(sl[2]! * Math.PI / 180)];
      let inside = 0; for (let i = 0; i <= 20; i++) { const f = i / 20 - 0.5; if (fill.isPointInFill(new DOMPoint(mid[0]! + u[0]! * f * L, mid[1]! + u[1]! * f * L))) inside++; }
      // it hangs beneath its cushion, clear of it, on a stem of ten pixels off the twig run out to it; one whose blade lies
      // over the cushion's rim instead is kept in over, which the test holds empty
      if (!inside) {
        out.below++;
        const A = pts.reduce((a: number[], q, i) => (a.push(i ? a[i - 1]! + Math.hypot(q[0]! - pts[i - 1]![0]!, q[1]! - pts[i - 1]![1]!) : 0), a), []), d = A[A.length - 1]! - 10;
        let j = 1; while (j < A.length - 1 && A[j]! < d) j++;
        const f = Math.max(0, Math.min(1, (d - A[j - 1]!) / ((A[j]! - A[j - 1]!) || 1))), b = [pts[j - 1]![0]! + (pts[j]![0]! - pts[j - 1]![0]!) * f, pts[j - 1]![1]! + (pts[j]![1]! - pts[j - 1]![1]!) * f], sb = Math.hypot(E[0]! - b[0]!, E[1]! - b[1]!);
        if (sb < 9 || sb > 10.6) bad('a hanging stem not ten pixels', [id, sb]);
        // just beneath its cushion: its blade's top no more than a leaf's length under the cushion's lowest edge, never left
        // dangling below; beside a desktop or tablet tree under its flat underside, inside where either round end begins
        const nr = [-u[1]!, u[0]!], tops = [[u[0]! * L / 2, u[1]! * L / 2], [-u[0]! * L / 2, -u[1]! * L / 2], [nr[0]! * g.W / 2, nr[1]! * g.W / 2], [-nr[0]! * g.W / 2, -nr[1]! * g.W / 2]].map((v) => mid[1]! + v[1]!);
        const bb = fill.getBBox(), low = bb.y + bb.height, top = Math.min(...tops);
        if (top - low > L) bad('a failure dangling under its cushion', [id, +(top - low).toFixed(1), L]);
        const hx = L / 2 * Math.abs(u[0]!) + g.W / 2 * Math.abs(u[1]!), x0 = P.o[0] + c.x - c.a, x1 = P.o[0] + c.x + c.a;
        if (!B.L.narrow && (mid[0]! - hx < x0 + c.rL * c.h - 0.5 || mid[0]! + hx > x1 - c.rR * c.h + 0.5)) bad('a failure hung past its cushion\'s flat underside', [id, Math.round(mid[0]! - hx - x0 - c.rL * c.h), Math.round(x1 - c.rR * c.h - mid[0]! - hx)]);
        continue;
      }
      out.stem = Math.max(out.stem, st * hf);
      if (st > 0.42 * L + 0.01) bad('a long stem', [id, st, L]);
      out.over.push(inside / 21);
    }
  }
  return out;
};

/** Where each branch of the headline journey's refusals or failures leaves the trunk, against the knot the fixture pins
 *  for it by name: where most of its scenarios broke (the run's hop) or, where none broke, the last hop of their route, as
 *  read off the recorded runs and routes, never worked out again by the drawing's own rule. */
export const refusals = (pins: Record<string, string>) => {
  const w = (0, eval)('({ gw, gbModel })'), B = w.gw.B, M = w.gw.M || w.gbModel(), S = w.gw.state;
  const out: Array<{ id: string; tree: number; end: string; d: number; ra: number; side: boolean; failed: number }> = [];
  B.L.trees.forEach((T: any, ti: number) => {
    for (const b of T.br.filter((x: any) => x.pol)) {
      const P = B.pad[b.id], end = pins[b.id] ?? '', q = T.knots.find((k: any) => k.on === 't' && k.ids.some((id: string) => M.U[id]?.label === end));
      const failed = P.leaves.filter((x: any) => S.run[x.id]?.st === 'fail').length;
      if (!q) { out.push({ id: b.id, tree: ti, end, d: Infinity, ra: 0, side: false, failed }); continue; }
      const p0 = b.pts[0], conv = Math.sign(q.n[0] * q.side);
      out.push({ id: b.id, tree: ti, end, d: Math.hypot(p0[0] - q.bp[0], p0[1] - q.bp[1]), ra: q.ra, side: conv === Math.sign(b.dir), failed });
    }
  });
  return out;
};

/** Max's growth on the wood, measured from the tree's own geometry: every limb, knot, shoot, count and graft bud. */
export const growth = () => {
  const w = (0, eval)('({ gw, GB_NK })');
  const B = w.gw.B, L = B.L, kq: number = L.narrow ? w.GB_NK : 1;
  const out = { limbs: 0, knots: 0, shoots: 0, dormant: 0, tags: 0, rings: [] as string[], counts: [] as Array<{ parts: string[]; leaves: number; more: number }>, bad: [] as string[] };
  const bad = (what: string, v?: unknown) => out.bad.push(what + (v === undefined ? '' : ' ' + JSON.stringify(v)));
  const off = (p: number[], pts: number[][]) => Math.min(...pts.slice(1).map((b, i) => {
    const a = pts[i]!, vx = b[0]! - a[0]!, vy = b[1]! - a[1]!, t = Math.max(0, Math.min(1, ((p[0]! - a[0]!) * vx + (p[1]! - a[1]!) * vy) / (vx * vx + vy * vy || 1)));
    return Math.hypot(p[0]! - a[0]! - vx * t, p[1]! - a[1]! - vy * t);
  }));
  // every limb, a crown's shoulder limb as much as a branch, leaves its parent's centre line through a collar
  for (const e of Array.from(document.querySelectorAll('.gw-svg.gb path.w')) as any[]) {
    if (!e.__par) continue;
    out.limbs++;
    const d = off(e.__pts[0], e.__par);
    if (d > 1) bad('limb starts off its parent', d);
    if (!e.__col) bad('limb with no collar');
  }
  L.trees.forEach((T: any, ti: number) => {
    // the leader thins to a hair and forks into twigs inside its crest, never a blunt cap
    const n = T.tp.length - 1, forks = T.ctw.filter((t: any) => t.fork);
    if (T.tw[n] > 1.2) bad('leader ends blunt', T.tw[n]);
    if (forks.length < 2) bad('leader forks into fewer than two twigs', forks.length);
    for (const t of forks) if (Math.hypot(t.pts[0][0] - T.tp[t.bi][0], t.pts[0][1] - T.tp[t.bi][1]) > 0.01) bad('fork twig off the leader');
    for (const t of T.ctw.filter((x: any) => x.lb)) if (Math.hypot(t.pts[0][0] - T.tp[t.bi][0], t.pts[0][1] - T.tp[t.bi][1]) > 0.01) bad('crown limb off the leader');
    // a boss sits a quarter to two fifths of the girth off the centre line, on the outside of the bend wherever the wood bends;
    // two closer than 1.2 girths are one burl
    const byWood = new Map<string, any[]>();
    for (const q of T.knots) {
      out.knots++;
      const P = q.on === 't' ? { pts: T.tp } : T.br.find((b: any) => b.id === q.bid), k: number = q.k, m = P.pts.length - 1;
      const a = P.pts[Math.max(0, k - 6)], c = P.pts[Math.min(m, k + 6)], b = P.pts[k];
      const cv = (b[0] - (a[0] + c[0]) / 2) * q.n[0] + (b[1] - (a[1] + c[1]) / 2) * q.n[1];
      if (Math.abs(cv) > 1.2 && Math.sign(cv) !== q.side) bad('boss on the inside of the bend', [ti, q.ids]);
      const f = (q.off * q.side) / q.w;
      if (f < 0.24 || f > 0.41) bad('boss off its centre line by', [ti, q.ids, f]);
      byWood.set(q.on, [...(byWood.get(q.on) ?? []), q]);
    }
    for (const qs of byWood.values()) {
      qs.sort((a, b) => a.k - b.k);
      for (let i = 1; i < qs.length; i++) { const a = qs[i - 1], b = qs[i]; if (Math.hypot(a.bp[0] - b.bp[0], a.bp[1] - b.bp[1]) < 1.2 * Math.max(a.w, b.w) - 0.01) bad('bosses closer than 1.2 girths, not one burl', [a.ids, b.ids]); }
    }
  });
  // a shoot rises from its own knot's boss, a trunk's on the boss's own side, and none stands within 40 px of another
  const T0 = L.trees[0], X0: number = L.xs[0], gs: any[] = B.shootGeo ?? [], rest: any[] = B.shootRest ?? [];
  // the wood as drawn, and every fork: a limb's foot on its parent and a twig's on its limb, with the girth there
  const wood = Array.from(document.getElementById('gb-wood' + B.N)?.children ?? []) as SVGGeometryElement[], wpt = (B.svg as SVGSVGElement).createSVGPoint();
  const onWood = (x: number, y: number) => { wpt.x = x; wpt.y = y; return wood.some((e) => e.isPointInFill(wpt)); };
  const forks: number[][] = [];
  L.trees.forEach((T: any, i: number) => {
    const X: number = L.xs[i];
    for (const b of T.br) { forks.push([T.tp[b.k][0] + X, T.tp[b.k][1], T.tw[b.k]]); for (const t of b.twigs ?? []) forks.push([t.pts[0][0] + X, t.pts[0][1], b.w[t.bi] ?? b.w[0]]); }
    for (const t of T.ctw ?? []) forks.push([t.pts[0][0] + X, t.pts[0][1], T.tw[t.bi] ?? 1]);
  });
  if (wood.length < 1) bad('no wood to measure against');
  const label = (id: string) => (w.gw.M.U[id] || {}).label || id;
  for (const g of gs) {
    out.shoots++;
    if (g.tip[1] >= g.base[1]) bad('shoot does not rise', g.kid);
    const kn = T0.knots.find((q: any) => q.id === g.kid);
    if (kn) {
      if (Math.hypot(g.base[0] - kn.bp[0] - X0, g.base[1] - kn.bp[1]) > kn.rb + 0.5) bad('shoot not from its own knot', g.kid);
      if (kn.on === 't' && (g.ns[0] * kn.n[0] + g.ns[1] * kn.n[1]) * kn.side <= 0) bad('trunk shoot off its boss side', g.kid);
      // only on the outside of the bend
      const P = kn.on === 't' ? { pts: T0.tp } : T0.br.find((b: any) => b.id === kn.bid), m = P.pts.length - 1;
      const a = P.pts[Math.max(0, kn.k - 6)], c = P.pts[Math.min(m, kn.k + 6)], b = P.pts[kn.k];
      const cv = (b[0] - (a[0] + c[0]) / 2) * kn.n[0] + (b[1] - (a[1] + c[1]) / 2) * kn.n[1];
      if (Math.abs(cv) > 1.2 && (g.ns[0] * kn.n[0] + g.ns[1] * kn.n[1]) * Math.sign(cv) <= 0) bad('shoot on the inside of the bend', g.kid);
      // off a limb's first 15 per cent
      if (kn.on !== 't' && P.acc && P.acc[kn.k] < P.acc[m] * 0.15 - 0.01) bad('shoot in the first 15% of its limb', g.kid);
    }
    // never at a fork or in its crotch: one and a half girths of the wood it grows from clear of every fork
    const at = kn ? (kn.on === 't' ? T0.tw[kn.k] : T0.br.find((b: any) => b.id === kn.bid).w[kn.k]) : T0.tw[T0.tp.reduce((bi: number, q: number[], i: number) => Math.hypot(q[0]! + X0 - g.base[0], q[1]! - g.base[1]) < Math.hypot(T0.tp[bi][0] + X0 - g.base[0], T0.tp[bi][1] - g.base[1]) ? i : bi, 0)];
    for (const f of forks) if (Math.hypot(g.base[0] - f[0]!, g.base[1] - f[1]!) < 1.5 * at - 0.01) bad('shoot within 1.5 girths of a fork', [g.kid, Math.round(Math.hypot(g.base[0] - f[0]!, g.base[1] - f[1]!)), Math.round(at)]);
    // rising all the way, leaning no more than 35 degrees off upright
    if (g.pts.some((q: number[], i: number) => i && q[1]! >= g.pts[i - 1][1])) bad('shoot droops', g.kid);
    const lean = Math.atan2(Math.abs(g.tip[0] - g.base[0]), g.base[1] - g.tip[1]) * 180 / Math.PI;
    if (lean > 35.5) bad('shoot leans more than 35 degrees', [g.kid, Math.round(lean)]);
    // neither it nor its leaves lie on the wood
    for (const q of g.pts.slice(3)) if (onWood(q[0], q[1])) { bad('shoot runs over the wood', g.kid); break; }
    for (const el of Array.from(g.g?.querySelectorAll('.gb-lf.bud:not(.gone)') ?? []) as any[]) {
      const q = el.__q, th = q[2] * Math.PI / 180, sc = q[3] || 1;
      if ([4, 8, 12, 15].some((d) => onWood(q[0] + Math.cos(th) * d * sc, q[1] + Math.sin(th) * d * sc))) bad('shoot leaf over the wood', g.kid);
    }
    for (const h of gs) if (h !== g && Math.hypot(g.base[0] - h.base[0], g.base[1] - h.base[1]) < 40 * kq - 0.01) bad('two shoots within 40 px', [g.kid, h.kid]);
  }
  // a knot with no room for a shoot keeps its checks as a dormant bud on its own boss
  for (const g of rest) {
    out.dormant++;
    const kn = T0.knots.find((q: any) => q.id === g.kid);
    if (kn && Math.hypot(g.base[0] - kn.bp[0] - X0, g.base[1] - kn.bp[1]) > kn.rb + 0.5) bad('dormant bud not on its own knot', g.kid);
    // it rises, or on a limb's underside stands out about level; it never hangs
    if (g.tip[1] - g.base[1] > 0.4 * Math.hypot(g.tip[0] - g.base[0], g.tip[1] - g.base[1])) bad('dormant bud hangs', g.kid);
    if ([0.5, 0.75, 1].some((f) => onWood(g.base[0] + (g.tip[0] - g.base[0]) * f, g.base[1] + (g.tip[1] - g.base[1]) * f))) bad('dormant bud grows back into the wood', g.kid);
  }
  // its count of the checks its leaves do not show: the swollen tip of its own shoot (a dormant knot's, of the short stub it
  // puts out), a bud set on the very end of the shoot's path and turned to its tangent there, with no tie
  for (const g of [...gs, ...rest]) {
    const t = g.g?.querySelector('.shtag'), shown = !!t && getComputedStyle(t).display !== 'none';
    out.counts.push({ parts: g.uids.map(label), leaves: g.g ? g.g.querySelectorAll('.gb-lf.bud:not(.gone)').length : 0, more: shown ? Number(String(t.querySelector('.shn').textContent).replace('+', '')) : 0 });
    if (!shown) continue;
    out.tags++;
    for (const e of Array.from(t.querySelectorAll('.shtie')) as SVGPathElement[]) if (e.getAttribute('d') && e.getTotalLength() > 0) bad('count tied by a hairline', g.kid);
    const bud = t.querySelector('.sbud'), r = bud.getBBox(), m = bud.transform.baseVal.consolidate()?.matrix, P = g.pts as number[][] | undefined;
    if (!P || P.length < 2) { bad('count with no shoot of its own', g.kid); continue; }
    const end = P[P.length - 1]!, prev = P[P.length - 3] ?? P[0]!;
    if (!m || Math.hypot(m.e - end[0]!, m.f - end[1]!) >= 1) bad('count off its shoot’s tip', [g.kid, m ? [m.e, m.f] : null, end]);
    else { let da = Math.abs(Math.atan2(m.b, m.a) - Math.atan2(end[1]! - prev[1]!, end[0]! - prev[0]!)) * 180 / Math.PI; if (da > 180) da = 360 - da; if (da > 12) bad('count not turned to its shoot’s tangent', [g.kid, Math.round(da)]); }
    // a bud, not a pill: round at its foot on the tip, drawn to a point away from it, on along the shoot
    const d = bud.getAttribute('d') || '', nums = (d.match(/-?[\d.]+/g) || []).map(Number), apex = [nums[0]!, nums[1]!];
    if (/[aA]/.test(d) || Math.hypot(apex[0]!, apex[1]!) < Math.max(r.width, r.height) * 0.8 || apex[0]! <= 0) bad('count tag is not a bud pointing on from its shoot', g.kid);
  }
  const all = [...gs, ...rest];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i].g?.querySelector('.shtag .sbud'), b = all[j].g?.querySelector('.shtag .sbud');
    if (!a || !b || getComputedStyle(a.parentNode).display === 'none' || getComputedStyle(b.parentNode).display === 'none') continue;
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    if (p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) bad('two counts overlap', [all[i].kid, all[j].kid]);
  }
  // an existing flow is a graft bud at the knot it re-checks: a ring on the bark, off every shoot, nearer its own knot than any other
  for (const r of B.graftR ?? []) {
    const own = T0.knots.find((q: any) => q.id === r.kid), d = (q: any) => Math.hypot(r.c[0] - q.bp[0] - X0, r.c[1] - q.bp[1]);
    if (own && T0.knots.some((q: any) => q !== own && d(q) < d(own))) bad('graft bud nearer another knot', r.kid);
  }
  for (const el of Array.from(document.querySelectorAll('.gw-svg.gb .gb-gr'))) {
    if (el.classList.contains('gone')) continue;
    out.rings.push(el.getAttribute('aria-label') ?? '');
    if (el.closest('.budg')) bad('graft bud on a shoot');
    if (!el.querySelector('ellipse.gring')) bad('graft bud with no swelling');
  }
  // one swelling of the bark for each flow, up to five, and past five the fifth carries the rest as a count bud: bark-toned,
  // longer along the grain than across it, lit on its rim and tipped with a tiny bud; never a ring, and never '×N' text
  const byKnot = new Map<string, any[]>();
  for (const r of B.graftR ?? []) byKnot.set(r.kid, [...(byKnot.get(r.kid) ?? []), r]);
  const rgb = (c: string) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  if (document.querySelector('.gw-svg.gb .gnum')) bad('graft count written as \u00d7N');
  for (const [kid, rs] of byKnot) {
    const els = rs.map((r: any) => B.bud[r.xid]).filter((e: Element | undefined) => e && !e.classList.contains('gone'));
    const drawn = els.filter((e: Element) => getComputedStyle(e.querySelector('.gsw')!).display !== 'none');
    if (drawn.length !== Math.min(5, rs.length)) bad('graft swellings for ' + rs.length + ' flows', [kid, drawn.length]);
    const num = drawn.map((e: Element) => e.querySelector('.shtag .shn')?.textContent ?? '').filter(Boolean);
    if (rs.length > 5 ? num.join() !== '+' + (rs.length - 5) : num.length) bad('graft count', [kid, num]);
    for (const e of drawn) {
      const b = e.querySelector('ellipse.gring')!, rx = Number(b.getAttribute('rx')), ry = Number(b.getAttribute('ry'));
      if (!(rx >= 3.5 && rx <= 5 && ry >= 2 && ry <= 3 && rx > ry)) bad('graft swelling not about 8 by 5', [kid, rx, ry]);
      const [r, g2, bl] = rgb(getComputedStyle(b).fill);
      if (Math.max(r!, g2!, bl!) - Math.min(r!, g2!, bl!) > 50 || g2! > r!) bad('graft swelling not in bark tones', [kid, getComputedStyle(b).fill]);
      if (!e.querySelector('.gcres') || !e.querySelector('.gtip')) bad('graft swelling without its lit rim and bud tip', kid);
      if (e.querySelector('circle:not(.hitc)')) bad('graft bud drawn as a ring', kid);
    }
  }
  return out;
};

/** The existing flows as the tree shows them, knot by knot: one swelling of the bark for each flow, up to five, strung along
 *  the grain at least two radii apart, each centred within its radius of the limb's bark; past five the fifth carries the rest
 *  as a count bud, '+N'. Nothing is ever written '×N'. */
export const graftBuds = () => {
  const B = (0, eval)('gw').B, out = { knots: 0, swellings: 0, counts: [] as string[], bad: [] as string[] };
  const bad = (what: string, v?: unknown) => out.bad.push(what + (v === undefined ? '' : ' ' + JSON.stringify(v)));
  const seen = (e: Element | null) => { if (!e) return false; for (let n: Element | null = e; n && n !== B.svg; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden') return false; } return e.getBoundingClientRect().width > 0; };
  if (B.svg.querySelector('.gnum')) bad('an existing flow counted in ×N text');
  const wood = (Array.from(B.svg.querySelectorAll('path')) as any[]).filter((p) => p.__pts && !p.closest('.stub') && seen(p));
  const inW = (x: number, y: number) => wood.some((p) => p.isPointInFill(new DOMPoint(x, y)));
  const byKnot = new Map<string, any[]>();
  for (const r of B.graftR ?? []) byKnot.set(r.kid, [...(byKnot.get(r.kid) ?? []), r]);
  for (const [kid, rs] of byKnot) {
    const els = rs.map((r: any) => [r, B.bud[r.xid]] as [any, Element]).filter(([, e]) => seen(e));
    if (!els.length) continue;
    out.knots++;
    const sw = els.filter(([, e]) => seen(e.querySelector('.gsw')));
    out.swellings += sw.length;
    if (sw.length !== Math.min(5, rs.length)) bad('swellings for ' + rs.length + ' flows', [kid, sw.length]);
    const c = sw.map(([r, e]) => { const g = e.querySelector('ellipse.gring')!; return [Number(g.getAttribute('cx')), Number(g.getAttribute('cy')), r.r as number]; });
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) {
      const d = Math.hypot(c[i]![0]! - c[j]![0]!, c[i]![1]! - c[j]![1]!);
      if (d < 2 * Math.max(c[i]![2]!, c[j]![2]!) - .01) bad('two swellings nearer than two radii', [kid, +d.toFixed(1)]);
    }
    // the bark runs within one radius of its centre: some of the disc is wood and some is not
    for (const [x, y, R] of c) {
      const s0 = inW(x!, y!);
      let edge = false;
      for (let a = 0; a < 32 && !edge; a++) for (const f of [.25, .5, .75, 1]) if (inW(x! + Math.cos(a * Math.PI / 16) * R! * f, y! + Math.sin(a * Math.PI / 16) * R! * f) !== s0) { edge = true; break; }
      if (!edge) bad('swelling further than its radius from the bark', [kid, Math.round(x!), Math.round(y!)]);
    }
    const tags = sw.map(([, e]) => e.querySelector('.shtag')).filter(seen);
    const txt = tags.map((t) => t!.querySelector('.shn')?.textContent ?? '');
    if (rs.length > 5 ? txt.join() !== '+' + (rs.length - 5) : tags.length) bad('count on the swellings', [kid, rs.length, txt]);
    if (txt.length) out.counts.push(txt.join());
  }
  return out;
};

/** Every shown name's leader against every count drawn on the tree, in page pixels: the nearest each leader comes to the box
 *  of any count, its own knot's included. */
export const leadersByCounts = () => {
  const B = (0, eval)('gw').B, svg = B.svg as SVGSVGElement;
  const boxes = (Array.from(svg.querySelectorAll('.shtag')) as SVGGraphicsElement[]).map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0);
  const near: Array<[string, number]> = [];
  for (const id in B.klbl) {
    const t = B.klbl[id] as Element & { __ld?: SVGPathElement }, ld = t.__ld;
    if (!t.classList.contains('on') || !ld || !ld.getAttribute('d')) continue;
    const m = ld.getScreenCTM()!, len = ld.getTotalLength();
    let d = Infinity;
    for (let s = 0; s <= len; s += 0.5) {
      const q = ld.getPointAtLength(s), x = m.a * q.x + m.c * q.y + m.e, y = m.b * q.x + m.d * q.y + m.f;
      for (const o of boxes) d = Math.min(d, Math.hypot(Math.max(o.left - x, 0, x - o.right), Math.max(o.top - y, 0, y - o.bottom)));
    }
    near.push([t.textContent ?? '', Math.round(d * 10) / 10]);
  }
  return { counts: boxes.length, near };
};

/** The wood a pad sits on, from the drawn page: each branch's girth where it leaves the trunk against the trunk's there, each
 *  limb's two collar fillets (how far each reaches along the parent past the limb's edge, and along the limb past the
 *  parent's edge, in the limb's own base girths), and under each cushion the twigs that show below its underside. */
export const ramify = () => {
  const w = (0, eval)('({ gw })'), B = w.gw.B, L = B.L, svg = B.svg as SVGSVGElement, out = { branches: [] as number[], ends: [] as number[], holds: [] as number[], risers: [] as Array<{ id: string; forks: number }>, fillets: [] as Array<{ id: string; along: number[] }>, cushions: [] as Array<{ pid: string; k: number; n: number; forks: number }>, stilts: [] as Array<{ at: string; len: number }>, forks: [] as Array<{ id: string; min: number; n: number }>, tall: [] as Array<{ Ht: number; D: number; low: number; crest: boolean; under: number }>, crest: [] as Array<{ sw: number; lum: number; others: number[]; lums: number[] }> };
  for (const T of L.trees) for (const b of T.br) {
    out.branches.push(b.b / b.Tk, b.w[0] / b.Tk); out.ends.push(b.w[b.w.length - 1] / b.Tk);
    // its girth a caliper and a half (of its own) past the trunk's side, against its collar's
    const s = b.Tk / 2 + 1.5 * b.b; let i = 1; while (i < b.acc.length - 1 && b.acc[i] < s) i++;
    out.holds.push(b.w[i] / b.b);
    // and a refusals' branch on out under its pad to where its first twigs fork (under its inner cushion, at most six tenths
    // of its run): its collar's girth all the way, so it never reads as a wire
    if (b.pol) { const g = T.pads[b.id].geo, P0 = b.pts[0], xIn = Math.min(...g.cs.filter((c: any) => c.seat !== null).map((c: any) => b.inner + g.PW / 2 + c.x * b.dir - .66 * c.a), b.inner + g.PW / 2);
      let mn = Infinity, n = 0; b.pts.forEach((q: number[], k: number) => { const x = (q[0]! - P0[0]) * b.dir; if (x >= b.Tk / 2 && x <= xIn && b.acc[k] <= .6 * b.len) { mn = Math.min(mn, b.w[k] / b.b); n++; } });
      out.forks.push({ id: b.id, min: mn, n }); }
    // a raised crest's riser: how many limbs fork off it just under the crest, each leaving it no more than ten pixels
    // under the crest's underside (so the crest sits on one limb that ramifies under it, not on stilts from low down)
    const rz = (b.twigs ?? []).find((t: any) => t.lb), cr = T.pads[b.id]?.geo.cs.find((c: any) => c.role === 'crest' && c.seat === null);
    if (rz && cr) { const yb = b.o[1] + cr.b; out.risers.push({ id: b.id, forks: (b.twigs as any[]).filter((t) => t.c && t.c.pts === rz.pts && t.pts[0][1] - yb >= 0 && t.pts[0][1] - yb <= 10).length }); }
  }
  // each trunk's height against its girth, and how high its lowest branch leaves it; and whether its crown's crest is raised
  for (const T of L.trees) out.tall.push({ Ht: T.Ht, D: T.D, low: Math.min(...T.hs) * T.Ht, crest: T.pads[T.apex.id]?.geo.cs.some((c: any) => c.role === 'crest' && c.seat === null) ?? false, under: T.knots.filter((q: any) => q.on === 't' && q.k < Math.min(...T.br.map((b: any) => b.k))).reduce((a: number, q: any) => a + (q.ids ?? [q.id]).length, 0) });
  // the crown's crest's rim against every other cushion's: its width and how dark it is
  { const lumOf = (c: string) => { const n = (c.match(/[\d.]+/g) ?? []).map(Number), [r, g, b] = c.startsWith('color(') ? n.slice(0, 3) : n.slice(0, 3).map((v) => v / 255); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    for (const T of L.trees) { const cp = B.pad[T.apex.id]; if (!cp) continue; const cr = cp.el.querySelector('.cush.ccr .pfill'); if (!cr) continue;
      const others = (Array.from(svg.querySelectorAll('.cush .pfill')) as Element[]).filter((f) => f !== cr && f.getBoundingClientRect().width > 0).map((f) => getComputedStyle(f));
      out.crest.push({ sw: parseFloat(getComputedStyle(cr).strokeWidth), lum: lumOf(getComputedStyle(cr).stroke), others: others.map((c) => parseFloat(c.strokeWidth)), lums: others.map((c) => lumOf(c.stroke)) }); } }
  // a point and the arc length along a polyline, both ways
  const acc = (p: number[][]) => p.reduce((a: number[], q, i) => (a.push(i ? a[i - 1]! + Math.hypot(q[0]! - p[i - 1]![0]!, q[1]! - p[i - 1]![1]!) : 0), a), []);
  const proj = (p: number[][], q: number[]) => { const A = acc(p); let best = Infinity, s = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1]!, c = p[i]!, vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((q[0]! - a[0]!) * vx + (q[1]! - a[1]!) * vy) / l)), d = Math.hypot(q[0]! - a[0]! - vx * t, q[1]! - a[1]! - vy * t); if (d < best) { best = d; s = A[i - 1]! + t * Math.sqrt(l); } } return s; };
  const at = (A: number[], s: number, v: number[]) => { let i = 1; while (i < A.length - 1 && A[i]! < s) i++; const t = Math.max(0, Math.min(1, (s - A[i - 1]!) / ((A[i]! - A[i - 1]!) || 1))); return v[i - 1]! + (v[i]! - v[i - 1]!) * t; };
  for (const e of Array.from(svg.querySelectorAll('path.w')) as any[]) {
    if (!e.__par || !e.__pw || getComputedStyle(e).display === 'none') continue;
    const pts: number[][] = e.__pts, wd: number[] = e.__w, b = wd[0]!, pp: number[][] = e.__par, Tk: number = e.__pw[e.__pk], A = acc(pts), half = at(A, Tk / 2, wd) / 2, sk = acc(pp)[e.__pk]!;
    const fills = (e.__on as Element[]).filter((f) => f.tagName === 'path' && f.isConnected && !f.closest('clipPath') && !f.classList.contains('filsh'));
    const along = fills.map((f) => { const n = (f.getAttribute('d')!.match(/-?[\d.]+/g) ?? []).map(Number), a = [n[0]!, n[1]!], c = [n[4]!, n[5]!]; return [(Math.abs(proj(pp, a) - sk) - half) / b, (proj(pts, c) - Tk / 2) / b]; }).flat();
    out.fillets.push({ id: e.getAttribute('class') + ' ' + Math.round(pts[0]![0]!) + ',' + Math.round(pts[0]![1]!), along });
  }
  // every cushion as drawn, its lowest edge and its span; every twig as drawn, sampled every half pixel
  const fills = Array.from(svg.querySelectorAll('.jg .pfill')).filter((f) => f.getBoundingClientRect().width > 0 && getComputedStyle(f.closest('.cush') ?? f).display !== 'none') as SVGGeometryElement[];
  const pt = svg.createSVGPoint(), inFill = (x: number, y: number) => fills.some((f) => { const m = f.getScreenCTM()!.inverse().multiply(svg.getScreenCTM()!), q = new DOMPoint(x, y).matrixTransform(m); pt.x = q.x; pt.y = q.y; return f.isPointInFill(pt); });
  const twigs = (Array.from(svg.querySelectorAll('path.tw')) as any[]).filter((t) => t.__pts && t.getBoundingClientRect().width > 0).map((t) => { const p: number[][] = t.__pts, s: number[][] & { fk?: boolean } = []; s.fk = t.classList.contains('fk'); for (let i = 1; i < p.length; i++) { const a = p[i - 1]!, c = p[i]!, n = Math.max(1, Math.ceil(Math.hypot(c[0]! - a[0]!, c[1]! - a[1]!) * 2)); for (let j = 0; j < n; j++) s.push([a[0]! + (c[0]! - a[0]!) * j / n, a[1]! + (c[1]! - a[1]!) * j / n]); } return s; });
  for (const pid in B.pad) {
    const P = B.pad[pid]; if (getComputedStyle(P.jg).display === 'none') continue;
    P.cu.forEach((c: any, k: number) => {
      const f = c.el.querySelector('.pfill') as SVGGraphicsElement; if (!f || f.getBoundingClientRect().width === 0 || getComputedStyle(c.el).display === 'none') return;
      const bb = f.getBBox(), m = svg.getScreenCTM()!.inverse().multiply(f.getScreenCTM()!), p0 = new DOMPoint(bb.x, bb.y).matrixTransform(m), p1 = new DOMPoint(bb.x + bb.width, bb.y + bb.height).matrixTransform(m);
      const shows = twigs.filter((s) => s.some((q) => q[0]! > p0.x && q[0]! < p1.x && q[1]! >= p1.y + 4 && q[1]! <= p1.y + 8 && !inFill(q[0]!, q[1]!)));
      // (of those, the forks it is lifted on, .fk on a branch and in the crown alike, not a leaf's own twig or the twig run
      // out to a failure that hangs beneath it)
      out.cushions.push({ pid, k, n: shows.length, forks: shows.filter((s) => s.fk).length });
    });
  }
  // every twig a cushion is lifted on (not a leaf's own: neither a leaf's stem nor the twig run out under its cushion to a
  // failure that hangs beneath it, which must show): how much of it shows, clear of every cushion and of the wood it
  // leaves, so a twig is a short fork under its cushion and never a stilt
  const limbs = (Array.from(svg.querySelectorAll('path.w')) as SVGGeometryElement[]).filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none');
  const inWood = (x: number, y: number) => limbs.some((e) => { const m = e.getScreenCTM()!.inverse().multiply(svg.getScreenCTM()!), q = new DOMPoint(x, y).matrixTransform(m); pt.x = q.x; pt.y = q.y; return e.isPointInFill(pt); });
  const runs = new Set(Object.values(B.ltwr ?? {}) as Element[]);
  (Array.from(svg.querySelectorAll('path.tw:not(.lt)')) as any[]).filter((t) => !runs.has(t)).filter((t) => t.__pts && t.getBoundingClientRect().width > 0 && !t.closest('.off, .gone, .cut') && getComputedStyle(t).display !== 'none').forEach((t) => {
    const p: number[][] = t.__pts; let n = 0;
    for (let i = 1; i < p.length; i++) { const a = p[i - 1]!, c = p[i]!, m = Math.max(1, Math.ceil(Math.hypot(c[0]! - a[0]!, c[1]! - a[1]!) * 2)); for (let j = 0; j < m; j++) { const x = a[0]! + (c[0]! - a[0]!) * j / m, y = a[1]! + (c[1]! - a[1]!) * j / m; if (!inFill(x, y) && !inWood(x, y)) n++; } }
    out.stilts.push({ at: Math.round(p[0]![0]!) + ',' + Math.round(p[0]![1]!), len: n / 2 });
  });
  return out;
};

/** Every leaf that hangs as drawn: whether any of it runs past its cushion's ends; whether it sits on the cushion's rim; and,
 *  either way, whether its stem, the last ten pixels of its own path, leaves wood that shows, wood other than that path
 *  (its own twig and stem), and how much of the twig it hangs from (its own path, and the twig its stem leaves) lies under a
 *  cushion. */
export const hung = (wide: boolean) => {
  const B = (0, eval)('gw').B, svg = B.svg as SVGSVGElement, out = { n: 0, rim: 0, bad: [] as string[], runs: [] as number[] };
  const shown = (e: Element) => e.getBoundingClientRect().width > 0 && !e.closest('.off, .gone, .cut') && getComputedStyle(e).display !== 'none' && getComputedStyle(e).opacity !== '0';
  const fills = (Array.from(svg.querySelectorAll('.pfill')) as SVGGeometryElement[]).filter((f) => shown(f) && shown(f.closest('.cush') ?? f));
  const woodAll = (Array.from(svg.querySelectorAll('path.w, path.tw')) as SVGGeometryElement[]).filter(shown);
  const pt = svg.createSVGPoint(), inEl = (e: SVGGeometryElement, x: number, y: number) => { const m = e.getScreenCTM()!.inverse().multiply(svg.getScreenCTM()!), q = new DOMPoint(x, y).matrixTransform(m); pt.x = q.x; pt.y = q.y; return e.isPointInFill(pt); };
  const under = (x: number, y: number) => fills.some((f) => inEl(f, x, y));
  const len = (p: number[][]) => p.reduce((a, q, i) => a + (i ? Math.hypot(q[0]! - p[i - 1]![0]!, q[1]! - p[i - 1]![1]!) : 0), 0);
  // a path's points every half pixel along it
  const samples = (p: number[][]) => { const s: number[][] = []; for (let i = 1; i < p.length; i++) { const a = p[i - 1]!, c = p[i]!, n = Math.max(1, Math.ceil(Math.hypot(c[0]! - a[0]!, c[1]! - a[1]!) * 2)); for (let j = 0; j < n; j++) s.push([a[0]! + (c[0]! - a[0]!) * j / n, a[1]! + (c[1]! - a[1]!) * j / n]); } return s; };
  for (const pid in B.pad) {
    const P = B.pad[pid]; if (!shown(P.jg)) continue;
    for (const [id, sl] of P.geo.slot as Map<string, number[]>) {
      const tw = ((B.ltw ?? {})[id] ?? [])[0], leaf = B.leaf[id];
      if (!sl[4] || !tw || !leaf || !shown(tw) || leaf.classList.contains('cut') || leaf.classList.contains('gone')) continue;
      out.n++;
      const p: number[][] = tw.__pts, A: number[] = [0];
      for (let i = 1; i < p.length; i++) A.push(A[i - 1]! + Math.hypot(p[i]![0]! - p[i - 1]![0]!, p[i]![1]! - p[i - 1]![1]!));
      // its stem's base, ten pixels back from its end, and the wood that stem leaves: within two pixels of its base, wood that
      // shows there (outside every cushion), its own path (twig and stem) not counted, so the stem leaves a twig or a limb
      const L = A[A.length - 1]! - 10; let i = 1; while (i < A.length - 1 && A[i]! < L) i++;
      const f = Math.max(0, Math.min(1, (L - A[i - 1]!) / ((A[i]! - A[i - 1]!) || 1))), b = [p[i - 1]![0]! + (p[i]![0]! - p[i - 1]![0]!) * f, p[i - 1]![1]! + (p[i]![1]! - p[i - 1]![1]!) * f];
      const own = new Set<Element>(((B.ltw ?? {})[id] ?? []) as Element[]), wood = woodAll.filter((e) => !own.has(e) && (e as any).__pts !== p);
      const ring = [0, 1, 2].flatMap((r) => Array.from({ length: r ? 12 : 1 }, (_, k) => [b[0]! + r * Math.cos(k * Math.PI / 6), b[1]! + r * Math.sin(k * Math.PI / 6)]));
      const from = wood.filter((e) => ring.some((q) => !under(q[0]!, q[1]!) && inEl(e, q[0]!, q[1]!)));
      // the twig it hangs from: its own path and any twig (not a limb) its stem leaves
      const twigs = [p, ...from.filter((e) => e.matches('path.tw') && (e as any).__pts).map((e) => (e as any).__pts as number[][])];
      // none of it trails past its cushion's ends: the twig and the blade inside them, the blade's middle a leaf's width in from each
      const g = P.geo, k = g.cOf.get(id), c = g.cs[k], x0 = P.o[0] + c.x - c.a, x1 = P.o[0] + c.x + c.a, mx = P.o[0] + sl[0]!, th = sl[2]! * Math.PI / 180;
      const hx = g.L / 2 * Math.abs(Math.cos(th)) + g.W / 2 * Math.abs(Math.sin(th)), xs = twigs.flat().map((q) => q[0]!);
      if (mx - hx < x0 - 0.5 || mx + hx > x1 + 0.5 || Math.min(...xs) < x0 - 0.5 || Math.max(...xs) > x1 + 0.5 || Math.min(mx - x0, x1 - mx) < g.W)
        out.bad.push(pid + ' ' + id + ': past its cushion\'s ends ' + JSON.stringify([mx - hx - x0, x1 - mx - hx, Math.min(...xs) - x0, x1 - Math.max(...xs)].map(Math.round)));
      // where there is no room for that beneath its cushion it sits on the cushion's lower rim instead, its blade over the rim by
      // about three tenths; and even there its twig shows and its stem leaves wood that shows, as below
      const fill = P.cu[k].el.querySelector('.pfill') as SVGGeometryElement, my = P.o[1] + sl[1]!;
      let over = 0; for (let i = 0; i <= 20; i++) { const f = i / 20 - 0.5; if (inEl(fill, mx + Math.cos(th) * f * g.L, my + Math.sin(th) * f * g.L)) over++; }
      if (over) { out.rim++; if (over / 21 <= 0.12 || over / 21 >= 0.5) out.bad.push(pid + ' ' + id + ': on the rim, ' + Math.round(over / 21 * 100) + '% of its blade over it'); }
      // one that hangs beneath its cushion hangs under its flat underside, its blade inside where either round end begins,
      // so it never reads as hanging past the pad (beside a desktop or tablet tree: a phone's small crown may have room for
      // neither that nor its rim, and keeps the rule above); and on a short twig, never a wire run out under the pad
      if (!over) {
        if (wide && (mx - hx < x0 + c.rL * c.h - 0.5 || mx + hx > x1 - c.rR * c.h + 0.5)) out.bad.push(pid + ' ' + id + ': hangs past its cushion\'s flat underside ' + JSON.stringify([mx - hx - x0 - c.rL * c.h, x1 - c.rR * c.h - mx - hx].map(Math.round)));
        for (const q of twigs.length > 1 ? twigs.slice(1) : [[]]) out.runs.push((len(p) + len(q)) / g.L);
      }
      // on the rim or beneath it, no more than two fifths of the twig it hangs from lies under a cushion: its own path, and
      // the twig its stem leaves
      for (const q of twigs) {
        const s = samples(q), hid = s.filter((v) => under(v[0]!, v[1]!)).length / (s.length || 1);
        if (hid > 0.4) out.bad.push(pid + ' ' + id + (over ? ' (on the rim)' : '') + ': ' + Math.round(hid * 100) + '% of ' + (q === p ? 'its twig' : 'the twig its stem leaves') + ' under a cushion');
      }
      // its stem leaves wood that shows: the stem's base clear of every cushion, with wood other than its own path within two
      // pixels of it, outside every cushion
      if (under(b[0]!, b[1]!)) out.bad.push(pid + ' ' + id + (over ? ' (on the rim)' : '') + ': its stem leaves wood under a cushion ' + JSON.stringify(b.map(Math.round)));
      else if (!from.length) out.bad.push(pid + ' ' + id + (over ? ' (on the rim)' : '') + ': its stem leaves no wood that shows but its own ' + JSON.stringify(b.map(Math.round)));
    }
  }
  return out;
};

/** The leader's end, painted fresh in the page with this state: its last girth against its foot's, the outline round its end
 *  (each point of it past the end of the spine, as a fraction of the half-girth there, and how far the end bows out of
 *  a straight cut), and, with the trunk's reveal held at a quarter, a half and three quarters of its length, the wood that
 *  shows along the spine: the front the last of it, its width a quarter of a caliper behind the front against its width one
 *  caliper behind the front, how far off the spine it sits there (against the width one caliper back, or 5 px on a thin sapling), and how
 *  much of its own girth shows one caliper back; held at a twentieth, a tenth and three twentieths, how wide the wood shows
 *  where a tip a third of the foot wide would be whole; how far the leader turns over its last ten steps; and how long
 *  the trunk's reveal runs. */
export const tip = ({ s, v }: { s: unknown; v: unknown }) => {
  const w = (0, eval)('({ gw, growPaint })'); w.gw.state = s; w.gw.view = v; w.gw.saved = Date.now(); w.gw.tree = 'grove'; w.growPaint();
  const B = w.gw.B, T = B.L.trees[0], el = (Array.from(B.svg.querySelectorAll('path.w')) as any[]).find((e) => e.__w === T.tw);
  const out = { apex: T.tw.at(-1) / T.tw[0], r: T.tw.at(-1) / 2, cap: [] as number[], bow: 0, fronts: [] as Array<{ f: number; ratio: number; off: number; girth: number }>, heads: [] as Array<{ f: number; w: number; most: number }>, kink: 0, ms: 0 };
  const P: number[][] = el.__pts, e = P.at(-1)!, b = P.at(-2)!, m = Math.hypot(e[0]! - b[0]!, e[1]! - b[1]!) || 1, t = [(e[0]! - b[0]!) / m, (e[1]! - b[1]!) / m], r = T.tw.at(-1) / 2;
  const cap: number[][] = [];
  for (let l = 0, L = el.getTotalLength(); l <= L; l += 0.05) { const q = el.getPointAtLength(l), d = [q.x - e[0]!, q.y - e[1]!]; if (d[0]! * t[0]! + d[1]! * t[1]! > 0.02 && Math.hypot(d[0]!, d[1]!) < 2.5 * r + 0.5) cap.push([q.x, q.y]); }
  out.cap = cap.map((q) => Math.hypot(q[0]! - e[0]!, q[1]! - e[1]!) / r);
  if (cap.length > 1) { const a = cap[0]!, z = cap.at(-1)!, cl = Math.hypot(z[0]! - a[0]!, z[1]! - a[1]!) || 1; out.bow = Math.max(...cap.map((q) => Math.abs((z[0]! - a[0]!) * (q[1]! - a[1]!) - (z[1]! - a[1]!) * (q[0]! - a[0]!)) / cl)) / r; }
  // how far the leader turns from one step of its spine to the next over its last ten, in degrees
  for (let i = Math.max(1, P.length - 10); i < P.length - 1; i++) { const a = Math.atan2(P[i]![1]! - P[i - 1]![1]!, P[i]![0]! - P[i - 1]![0]!), c = Math.atan2(P[i + 1]![1]! - P[i]![1]!, P[i + 1]![0]! - P[i]![0]!); out.kink = Math.max(out.kink, Math.abs(((c - a) * 180 / Math.PI + 540) % 360 - 180)); }
  // the trunk's own reveal, held: its clip as computed at that moment, in the drawing's space, and the wood inside it
  const g = B.grow.find((q: any) => q.el === el), [vx, vy] = B.vb, A = [0]; out.ms = g ? g.ms : 0;
  for (let i = 1; i < P.length; i++) A.push(A[i - 1]! + Math.hypot(P[i]![0]! - P[i - 1]![0]!, P[i]![1]! - P[i - 1]![1]!));
  const len = A.at(-1)!, at = (d: number) => {
    let j = 1; while (j < P.length - 1 && A[j]! < d) j++;
    const u = Math.max(0, Math.min(1, (d - A[j - 1]!) / ((A[j]! - A[j - 1]!) || 1))), a = P[j - 1]!, c = P[j]!, n = Math.hypot(c[0]! - a[0]!, c[1]! - a[1]!) || 1;
    return { p: [a[0]! + (c[0]! - a[0]!) * u, a[1]! + (c[1]! - a[1]!) * u], n: [-(c[1]! - a[1]!) / n, (c[0]! - a[0]!) / n], w: T.tw[j - 1] + (T.tw[j] - T.tw[j - 1]) * u };
  };
  const clip = document.createElementNS('http://www.w3.org/2000/svg', 'path'), pt = B.svg.createSVGPoint(); B.svg.append(clip);
  const shows = (x: number, y: number) => { pt.x = x; pt.y = y; return clip.isPointInFill(pt) && el.isPointInFill(pt); };
  for (const f of [0.05, 0.1, 0.15, 0.25, 0.5, 0.75]) {
    if (!g || !g.a) break;
    const u = 1 - Math.pow(1 - Math.max(0, (f - g.f0) / (1 - g.f0)), 1 / 2.2);
    for (const a of g.a) { a.pause(); a.currentTime = u * g.ms; }
    const n = (getComputedStyle(g.cw).clipPath.match(/-?[\d.]+(e-?\d+)?/g) ?? []).map(Number), q: string[] = [];
    for (let i = 0; i + 1 < n.length; i += 2) q.push(n[i]! + vx + ' ' + (n[i + 1]! + vy));
    clip.setAttribute('d', 'M' + q.join(' L') + 'Z');
    let F = -1; for (let d = 0; d <= len; d += 0.25) { const o = at(d); if (shows(o.p[0]!, o.p[1]!)) F = d; else if (F >= 0 && d - F > 3) break; }
    const side = (d: number, sd: number) => { const o = at(d); let k = 0; for (let h = 0.05; h < o.w; h += 0.05) { if (shows(o.p[0]! + o.n[0]! * h * sd, o.p[1]! + o.n[1]! * h * sd)) k = h; else break; } return k; };
    // early on, the growing end: how wide the wood shows where a tip a third of the foot wide would be whole, against that
    const most = Math.max(0.33 * T.tw[0], T.tw.at(-1)), h0 = F - most / 2 - 0.4;
    if (f < 0.2) { out.heads.push({ f, w: side(h0, 1) + side(h0, -1), most }); continue; }
    const c = at(F).w, nl = side(F - c / 4, 1), nr = side(F - c / 4, -1), back = side(F - c, 1) + side(F - c, -1);
    out.fronts.push({ f, ratio: (nl + nr) / back, off: Math.abs(nl - nr) / Math.max(5, back), girth: back / at(F - c).w });
  }
  clip.remove();
  return out;
};

/** The tree's own clocks, read off the motion it set going: when each piece of wood, leaf, cushion, name, shoot and graft
 *  bud first shows, against when the wood that carries it is there. */
/** Every animation the page's own code starts, kept by its target: what a piece did is still there to read once it is over. */
export const logAnimations = () => {
  const an = new Map<Element, Animation[]>(), animate = Element.prototype.animate;
  (window as any).__an = an;
  Element.prototype.animate = function (this: Element, ...args: Parameters<Element['animate']>) { const a = animate.apply(this, args); an.set(this, [...(an.get(this) ?? []), a]); return a; };
};

export const timing = () => {
  const B = (0, eval)('gw').B;
  const out = { wood: 0, leaves: 0, cush: 0, labels: 0, shoots: 0, grafts: 0, forks: 0, bad: [] as string[] };
  const bad = (what: string, v?: unknown) => out.bad.push(what + (v === undefined ? '' : ' ' + JSON.stringify(v)));
  const log: Map<Element, Animation[]> = (window as any).__an, own = (el: Element | null | undefined) => (el && log.get(el)) || [];
  const start = (a: Animation) => Number(a.startTime ?? document.timeline.currentTime) + Number(a.effect!.getTiming().delay ?? 0);
  const keys = (a: Animation) => (a.effect as KeyframeEffect).getKeyframes();
  const dur = (a: Animation) => Number(a.effect!.getTiming().duration);
  // a piece of wood is revealed along its length on an ease-out: its front passes the point a fraction f along at
  // t0 + ms(1 - (1 - f)^(1/2.2)); the wood under a point is there once the first piece that carries it has passed
  const near = (pts: number[][], p: number[]) => {
    const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1]! + Math.hypot(pts[i]![0]! - pts[i - 1]![0]!, pts[i]![1]! - pts[i - 1]![1]!));
    let best = [Infinity, 0];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!, b = pts[i]!, vx = b[0]! - a[0]!, vy = b[1]! - a[1]!, t = Math.max(0, Math.min(1, ((p[0]! - a[0]!) * vx + (p[1]! - a[1]!) * vy) / (vx * vx + vy * vy || 1)));
      const d = Math.hypot(p[0]! - a[0]! - vx * t, p[1]! - a[1]! - vy * t);
      if (d < best[0]!) best = [d, (acc[i - 1]! + (acc[i]! - acc[i - 1]!) * t) / (acc[acc.length - 1] || 1)];
    }
    return best as [number, number];
  };
  const woodAt = (p: number[], pad: number, not?: unknown) => {
    let t = Infinity;
    for (const g of B.grow) { if (g === not || !g.pts) continue; const [d, f] = near(g.pts, p); if (f > 0.01 && d <= Math.max(...g.w) / 2 + pad) t = Math.min(t, g.t0 + g.ms * (1 - Math.pow(1 - f, 1 / 2.2))); }
    return t;
  };
  // when a cushion has grown to v of its size, from its own keyframes
  const cuAt = (P: any, k: number, v: number) => {
    const a = own(P.cu?.[k]?.gr)[0]; if (!a) return -Infinity;
    const ks = keys(a), sc = ks.map((q) => Number(String(q.transform).match(/scale\(([\d.]+)\)/)?.[1] ?? 1));
    for (let i = 1; i < ks.length; i++) if (sc[i]! >= v) { const o0 = ks[i - 1]!.computedOffset, o1 = ks[i]!.computedOffset; return start(a) + dur(a) * (o0 + ((o1 - o0) * (v - sc[i - 1]!)) / (sc[i]! - sc[i - 1]! || 1)); }
    return start(a) + dur(a);
  };
  // each piece of wood starts from wood that is already there
  for (const g of B.grow) {
    if (!g.pts) continue;
    const t = woodAt(g.pts[0], 1, g); if (t === Infinity) continue;
    out.wood++;
    if (g.t0 < t - 2) bad('wood starts before the wood it grows from reaches it', Math.round(t - g.t0));
  }
  // a limb's collar, its fillets and the shade in its crotch come in once its own reveal starts and are whole by the time
  // its front leaves its parent's edge, so the fork never shows the page or the parent's lit side as a seam
  for (const g of B.grow) {
    const el = g.el; if (!el || !el.__col || !el.__pw || !g.pts) continue;
    const A = [0]; for (let i = 1; i < g.pts.length; i++) A.push(A[i - 1]! + Math.hypot(g.pts[i][0] - g.pts[i - 1][0], g.pts[i][1] - g.pts[i - 1][1]));
    const Tk = el.__pw[el.__pk], fE = Math.min(1, Tk / 2 / (A[A.length - 1] || 1)), tE = g.t0 + g.ms * (1 - Math.pow(1 - Math.max(0, (fE - g.f0) / (1 - g.f0 || 1)), 1 / 2.2));
    for (const x of [el.__col, ...(el.__on as Element[]).filter((f) => f.tagName === 'path' && !f.closest('clipPath'))]) {
      const a = own(x)[0]; if (!a) continue;
      out.forks++;
      if (start(a) < g.t0 - 2) bad('fork filled before its limb starts', Math.round(g.t0 - start(a)));
      if (start(a) + dur(a) > Math.max(tE, g.t0 + 40) + 2) bad('fork filled after its limb leaves its parent', Math.round(start(a) + dur(a) - Math.max(tE, g.t0 + 40)));
    }
  }
  // a leaf opens out of its twig once the twig has grown and its cushion is all but whole
  for (const id in B.leaf) {
    const el = B.leaf[id], a = own(el.__g)[0], P = B.pad[el.__p]; if (!a || !P) continue;
    out.leaves++;
    const s = start(a), tw = (B.ltw ?? {})[id]?.[0], g = tw && B.grow.find((q: any) => q.el === tw);
    if (dur(a) < 150 || dur(a) > 180) bad('leaf opens over', dur(a));
    if (!/scale\(0\)/.test(String(keys(a)[0]!.transform))) bad('leaf does not open from its stalk', id);
    if (g && s < g.t0 + g.ms - 2) bad('leaf before its twig has grown', [id, Math.round(g.t0 + g.ms - s)]);
    const k = P.geo.cOf.get(id), c = k === undefined ? -Infinity : cuAt(P, k, 0.85);
    if (s < c - 2) bad('leaf before its cushion is all but whole', [id, Math.round(c - s)]);
  }
  // a cushion scales up from the fork its twigs leave the wood at, once the wood is there; never a patch ahead of it
  for (const pid in B.pad) {
    const P = B.pad[pid];
    (P.cu ?? []).forEach((u: any, k: number) => {
      const a = own(u.gr)[0]; if (!a) return;
      out.cush++;
      const k0 = keys(a)[0]!, m = String(k0.transform).match(/translate\(([-\d.]+)px, ?([-\d.]+)px\) scale\(([\d.]+)\)/);
      if (!m || Number(m[3]) > 0.1 || Number(k0.opacity) !== 0) return bad('cushion does not grow from a point', [pid, k]);
      const t = woodAt([Number(m[1]), Number(m[2])], 2);
      if (t === Infinity) bad('cushion grows from off the wood', [pid, k]);
      else if (start(a) < t - 2) bad('cushion grows before its wood reaches its fork', [pid, k, Math.round(t - start(a))]);
    });
  }
  // a pad's name, or its number, once its first cushion is half grown
  for (const key in B.lbl) {
    const a = own(B.lbl[key].el)[0]; if (!a) continue;
    out.labels++;
    const pid = B.pad[key] ? key : (B.padsOf[key] ?? []).find((p: string) => !B.pad[p].pol) ?? (B.padsOf[key] ?? [])[0], P = B.pad[pid];
    const half = P ? Math.min(...(P.cu ?? []).map((_: unknown, k: number) => cuAt(P, k, 0.5))) : -Infinity;
    if (start(a) < half - 2) bad('name before its pad is half grown', [key, Math.round(half - start(a))]);
  }
  // a shoot sprouts from its knot once the growing wood has passed it, and its count after it; a graft bud the same
  for (const rec of B.shootGeo ?? []) {
    const a = own(rec.fl)[0]; if (!a) continue;
    out.shoots++;
    const t = woodAt(rec.base, 6);
    if (t === Infinity) bad('shoot off the wood', rec.kid);
    else if (start(a) < t - 2) bad('shoot before the growing wood passes its knot', [rec.kid, Math.round(t - start(a))]);
    const c = own(rec.ctag)[0]; if (c && start(c) < start(a)) bad('count before its shoot', rec.kid);
  }
  for (const el of Array.from(B.svg.querySelectorAll('.gb-gr')) as Element[]) {
    const a = own(el)[0], c = el.querySelector('ellipse.gring'); if (!a || !c) continue;
    out.grafts++;
    const t = woodAt([Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))], 6);
    if (t === Infinity) bad('graft bud off the wood', el.getAttribute('data-k'));
    else if (start(a) < t - 2) bad('graft bud before the growing wood passes its knot', [el.getAttribute('data-k'), Math.round(t - start(a))]);
  }
  return out;
};

/** How a cut tree looks, part by part, for everything a preview greys: its paint and opacity as computed. */
export const looks = () => {
  const B = (0, eval)('gw').B, out: Record<string, string> = {};
  const roots = [...(new Set(Object.values(B.shoots ?? {})) as Set<any>)].filter((g) => g.g.classList.contains('pv-out')).map((g) => ['s:' + g.kid, g.fl] as const)
    .concat(Object.entries(B.leaf as Record<string, Element>).filter(([, el]) => el.classList.contains('pv-out')).map(([id, el]) => ['l:' + id, el] as const));
  for (const [k, el] of roots as [string, Element][]) Array.from(el.querySelectorAll('*')).forEach((e, i) => {
    const c = getComputedStyle(e); if (c.display === 'none' || c.opacity === '0' || e.getAnimations().length) return;
    out[k + ':' + i + ':' + e.getAttribute('class')] = [c.fill, c.stroke, c.fillOpacity, c.strokeOpacity, c.opacity].join(' ');
  });
  return out;
};

/** Everything one paint cut, read off the motion it set going. What grew in a chosen mode (real) is snipped at its collar
 *  and falls: the turn, the drop and the fade, and the callus the cut heals with. What was only ever previewed shrinks back
 *  into its collar as it fades, and leaves no mark. */
export const cuts = (real: boolean) => {
  const B = (0, eval)('gw').B, hf = B.svg.getBoundingClientRect().width / B.svg.viewBox.baseVal.width;
  const out = { shoots: 0, leaves: 0, calluses: 0, order: [] as number[][], bad: [] as string[] };
  const bad = (what: string, v?: unknown) => out.bad.push(what + (v === undefined ? '' : ' ' + JSON.stringify(v)));
  const own = (el: Element | null | undefined) => (el ? el.getAnimations().filter((a: any) => a.transitionProperty === undefined && a.animationName === undefined) : []);
  // a colour's luminance, from rgb() or from the color(srgb ...) a color-mix() computes to
  const lum = (c: string) => { const n = (c.match(/[\d.]+/g) ?? []).map(Number), k = /^color\(srgb/.test(c) ? 1 : 1 / 255; return (0.2126 * n[0]! + 0.7152 * n[1]! + 0.0722 * n[2]!) * k; };
  const keys = (a: Animation) => (a.effect as KeyframeEffect).getKeyframes();
  const TR = /translate\(([-\d.]+)px, ?([-\d.]+)px\) translate\(([-\d.]+)px, ?([-\d.]+)px\) rotate\(([-\d.]+)deg\)/;
  const SC = /translate\(([-\d.]+)px, ?([-\d.]+)px\) scale\(([\d.]+)\) translate\(([-\d.]+)px, ?([-\d.]+)px\)/;
  // a fall: half a second, gathering speed, turning 20 to 30 degrees about the cut and fading out as it drops along an arc
  const fall = (a: Animation | undefined, what: string, cut?: [number[], number]) => {
    if (!a) { bad(what + ' does not fall'); return -1; }
    const t = a.effect!.getTiming(), ks = keys(a), z = ks[ks.length - 1]!, m = String(z.transform).match(TR);
    if (t.duration !== 500) bad(what + ' falls over', t.duration);
    if (!/^ease-in$|^cubic-bezier\(0\.42, 0, 1, 1\)$/.test(String(t.easing))) bad(what + ' does not gather speed', t.easing);
    if (!m || Number(z.opacity) !== 0 || Number(ks[0]!.opacity) !== 1) { bad(what + ' does not fade as it falls'); return Number(t.delay); }
    const [dx, dy, px, py, th] = m.slice(1).map(Number) as [number, number, number, number, number];
    if (Math.abs(th) < 20 || Math.abs(th) > 30) bad(what + ' turns by', th);
    if (cut) {
      if (Math.hypot(px - cut[0][0]!, py - cut[0][1]!) > cut[1]) bad(what + ' does not turn about its cut', [px, py, cut[0]]);
      if (dy * hf < 39.9 || dy * hf > 80.1) bad(what + ' drops by', dy * hf);
      if (Math.sign(dx) !== Math.sign(th)) bad(what + ' tips one way and drifts the other');
      const mid = ks.find((k) => k.computedOffset > 0 && k.computedOffset < 1), mm = mid && String(mid.transform).match(TR);
      if (!mm || !(Number(mm[1]) / dx > Number(mm[2]) / dy)) bad(what + ' drops straight down, not along an arc');
    }
    return Number(t.delay);
  };
  // taken back: about a third of a second, gathering speed, shrinking to nothing about its collar as it fades, never turning
  const back = (a: Animation | undefined, what: string, at?: [number[], number]) => {
    if (!a) { bad(what + ' is not taken back'); return -1; }
    const t = a.effect!.getTiming(), ks = keys(a), k0 = ks[0]!, z = ks[ks.length - 1]!, m0 = String(k0.transform).match(SC), m = String(z.transform).match(SC);
    if (t.duration !== 360) bad(what + ' goes back over', t.duration);
    if (!/^ease-in$|^cubic-bezier\(0\.42, 0, 1, 1\)$/.test(String(t.easing))) bad(what + ' does not gather speed', t.easing);
    if (ks.some((k) => /rotate/.test(String(k.transform)))) bad(what + ' turns or falls, though it never grew', what);
    if (!m0 || !m || Number(m0[3]) !== 1 || Number(m[3]) > 0.05 || Number(k0.opacity) !== 1 || Number(z.opacity) !== 0) { bad(what + ' does not shrink to nothing as it fades', [k0.transform, z.transform]); return Number(t.delay); }
    if (Math.abs(Number(m[1]) + Number(m[4])) > 0.02 || Math.abs(Number(m[2]) + Number(m[5])) > 0.02 || m[1] !== m0[1] || m[2] !== m0[2]) bad(what + ' does not shrink about one point', z.transform);
    if (at && Math.hypot(Number(m[1]) - at[0][0]!, Number(m[2]) - at[0][1]!) > at[1]) bad(what + ' does not go back into its collar', [m[1], m[2], at[0]]);
    return Number(t.delay);
  };
  // a healed cut: a small roll of callus in the bark's own tones with a lit crescent on its lip, never a pale disc; on the
  // wood that stays; under any knot it touches, so a knot is always a raised boss above it; beside its knot, never on it
  const wood = getComputedStyle(B.svg.querySelector('path.w')).fill, knots = Array.from(B.svg.querySelectorAll('.kn')) as Element[];
  const woods = (Array.from(B.svg.querySelectorAll('path.w')) as SVGPathElement[]).filter((p) => p.getBoundingClientRect().width > 0);
  const callus = (sc: Element | null | undefined, what: string, boss?: { p: number[]; ra: number } | null) => {
    if (!sc || !sc.classList.contains('on') || getComputedStyle(sc).display === 'none') return bad('no callus where ' + what + ' was cut');
    out.calluses++;
    const cal = sc.querySelector('ellipse.cal'), cres = sc.querySelector('path.cres');
    if (!cal || !cres) return bad(what + ': a callus without its roll or its lit crescent');
    // big enough to read as a cut that healed, not a speck: six by four at the least
    const cx2 = 2 * Number(cal.getAttribute('rx')), cy2 = 2 * Number(cal.getAttribute('ry'));
    if (cx2 < 6 || cy2 < 4) bad(what + ': a callus under six by four', [cx2, cy2]);
    const fc = getComputedStyle(cal), lip = getComputedStyle(cres).stroke;
    if (/url\(/.test(fc.fill) || fc.stroke === 'none') bad(what + ': callus shaded, or with no rim');
    if (Math.abs(lum(fc.fill) - lum(wood)) > 0.15) bad(what + ': callus not in the bark’s tones', [fc.fill, wood]);
    if (lum(lip) < lum(fc.fill) + 0.1) bad(what + ': its crescent is not lit', [lip, fc.fill]);
    const cb = sc.getBoundingClientRect(), near = knots.filter((k) => { const r = (k.querySelector('.ring') ?? k).getBoundingClientRect(); return cb.left < r.right + 1 && r.left < cb.right + 1 && cb.top < r.bottom + 1 && r.top < cb.bottom + 1; });
    if (near.some((k) => !(sc.compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING))) bad(what + ': callus over a knot');
    const c = [Number(cal.getAttribute('cx')), Number(cal.getAttribute('cy'))];
    if (!woods.some((p) => p.isPointInFill(new DOMPoint(c[0], c[1])))) bad(what + ': callus off the wood', c);
    if (boss) {
      const d = Math.hypot(c[0]! - boss.p[0]!, c[1]! - boss.p[1]!);
      if (d < boss.ra) bad(what + ': callus on its knot', [d, boss.ra]);
      if (d > boss.ra + 14) bad(what + ': callus away from its knot', [d, boss.ra]);
    }
  };
  for (const g of new Set(Object.values(B.shoots ?? {})) as Set<any>) {
    if (!g.fade) continue;
    out.shoots++;
    const a = own(g.fl)[0], d = real ? fall(a, 'shoot ' + g.kid, [g.base, 0.1]) : back(a, 'shoot ' + g.kid, [g.base, 0.1]);
    out.order.push([g.base[1], d]);
    if (!g.g.classList.contains('pv-out')) bad('a cut shoot loses its preview look', g.kid);
    if (g.fl.querySelector('.gb-lf.pv-add')) bad('a cut shoot\'s leaf turns green', g.kid);
    // a shoot that grew heals where it was cut, beside its knot, from the snip, unless its branch goes too; one that never grew leaves nothing
    const bp = g.bid ? B.pad[g.bid] : null;
    if (real && !(bp && bp.pruned)) {
      callus(g.scar, 'shoot ' + g.kid, g.boss);
      const sa = own(g.scar)[0]; if (sa && Number(sa.effect!.getTiming().delay) > d) bad('callus shows after the snip', g.kid);
    } else if (g.scar?.classList.contains('on')) bad(real ? 'a callus on a branch that is cut away' : 'a mark where a shoot that never grew was', g.kid);
    // its count does not fall: it fades at the snip, in about 120 ms
    const tag = g.ctag;
    if (tag && getComputedStyle(tag).display !== 'none') {
      const ta = own(tag)[0];
      if (!ta) bad('count does not fade', g.kid);
      else { const t = ta.effect!.getTiming(); if (t.duration !== 120 || Number(t.delay) !== d || keys(ta).some((k) => k.transform)) bad('count does not just fade at the snip', [t.duration, t.delay, d]); }
    }
  }
  const groups = new Set<string>();
  for (const id in B.leaf) {
    const el = B.leaf[id]; if (!el.classList.contains('cut')) continue;
    out.leaves++;
    if (!el.classList.contains('pv-out')) bad('a cut leaf loses its preview look', id);
    // its twig goes with it, about where it left the wood
    const P = B.pad[el.__p], collar = P.rt.lt[id]?.pts[0], d = real ? fall(el.__fall?.[0], 'leaf ' + id) : back(el.__fall?.[0], 'leaf ' + id);
    if (el.__fall?.[1]) (real ? fall : back)(el.__fall[1], 'twig of ' + id, [collar, 0.1]);
    out.order.push([el.__y, d]);
    // one callus for the leaves a cushion lost, at the collar of one of them, where the bark shows; none for one that never grew
    const sc = B.scar?.[id];
    if (sc?.classList.contains('on')) {
      if (!real) bad('a mark where a leaf that never grew was', id);
      const k = el.__p + ':' + P.geo.cOf.get(id) + (P.geo.cs[P.geo.cOf.get(id)].hang.some((q: any) => q.id === id) ? 'h' : '');
      if (groups.has(k)) bad('a cushion’s cut leaves heal in more than one place', k); groups.add(k);
      callus(sc, 'leaf ' + id);
    }
  }
  if (real && !groups.size) bad('no leaf’s cut heals where the bark shows');
  // (the marks of cuts made before this paint, if a test listed them in window.__had, are the earlier cuts' own)
  const had: Element[] = (window as any).__had ?? [];
  if (!real && (Array.from(B.svg.querySelectorAll('.heal.on')) as Element[]).some((e) => !had.includes(e))) bad('a mark left by what never grew');
  // from the apex down, one about every 40 ms
  out.order.sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);
  for (let i = 1; i < out.order.length; i++) if (out.order[i]![1]! < out.order[i - 1]![1]!) bad('cut out of turn from the apex down', [out.order[i - 1], out.order[i]]);
  const ds = [...new Set(out.order.map((o) => o[1]!))].sort((a, b) => a - b);
  if (ds.length && ds[0] !== 0) bad('the first cut waits', ds[0]);
  for (let i = 1; i < ds.length; i++) if (ds[i]! < 600 && Math.abs(ds[i]! - ds[i - 1]! - 40) > 1) bad('cuts not 40 ms apart', ds);
  return out;
};

/** Once the leaves have gone, each branch the mode keeps nothing of: cut flush at the trunk, the collar and fillets it laid on
 *  the trunk gone with it, so nothing of it stands proud of the bark; healed with a callus if it grew (real), with no mark if
 *  it was only ever previewed; how it went, if it moved. And the crown, the tree's apex, keeps its outline, dimmed, over its wood. */
export const branches = ({ real, moving }: { real: boolean; moving: boolean }) => {
  const B = (0, eval)('gw').B, out = { cut: 0, bad: [] as string[] };
  const bad = (what: string, v?: unknown) => out.bad.push(what + (v === undefined ? '' : ' ' + JSON.stringify(v)));
  for (const pid in B.brEl) {
    const P = B.pad[pid], E = B.brEl[pid]; if (!P || !P.cut) continue;
    out.cut++;
    if (!P.jg.classList.contains('pruned') || getComputedStyle(P.jg).display !== 'none') bad('a cut branch still shows', pid);
    if ((E.on ?? []).length < 3 || E.on.some((e: SVGElement) => e.style.display !== 'none')) bad('a cut branch leaves its collar or fillets on the trunk', pid);
    const a = ((window as any).__an.get(P.jg) ?? []).at(-1) as Animation | undefined, ks = a ? (a.effect as KeyframeEffect).getKeyframes() : [];
    const sc = String(ks.at(-1)?.transform ?? '').match(/translate\(([-\d.]+)px, ?([-\d.]+)px\) scale\(([\d.]+)\)/);
    if (real) {
      if (!E.stub.classList.contains('on')) bad('no callus where a branch that grew was cut', pid);
      if (!E.stub.querySelector('ellipse.cal') || !E.stub.querySelector('path.cres')) bad('the branch’s callus has no roll or crescent', pid);
      else if (2 * Number(E.stub.querySelector('ellipse.cal').getAttribute('rx')) < 6 || 2 * Number(E.stub.querySelector('ellipse.cal').getAttribute('ry')) < 4) bad('the branch’s callus under six by four', pid);
      if (moving && sc) bad('a branch that grew shrinks back instead of being cut and dropped', pid);
    } else {
      if (E.stub.classList.contains('on')) bad('a mark where a branch that never grew was', pid);
      if (moving && (!sc || Number(sc[3]) > 0.05 || Math.hypot(Number(sc[1]) - E.col[0], Number(sc[2]) - E.col[1]) > 0.1)) bad('a branch that never grew is not taken back into its collar', [pid, ks.at(-1)?.transform]);
    }
  }
  for (const pid in B.pad) {
    const P = B.pad[pid]; if (!P.crown || !P.pruned) continue;
    if (getComputedStyle(P.jg).display === 'none' || P.cu.some((u: any) => u.el.classList.contains('off'))) bad('the crown is cut away, leaving its wood bare', pid);
  }
  return out;
};

/** The bushy tree with what Max adds: two existing flows through a part of the first journey, and four to six part checks
 *  on each part, so Max has shoots, counts and graft buds to grow and Min to cut. */
export function withMax(state: Awaited<ReturnType<typeof grownBushy>>['state']) {
  const j1 = state.journeys[0]!, unit = j1.units.find((id) => state.scenarios.some((x) => x.unit === id && x.mode === 'max' && !x.journey)) ?? j1.units[0]!;
  const src = { ...(state.scenarios.find((x) => x.unit === unit) ?? state.scenarios[0]!) };
  delete src.level; delete src.polarity;
  for (let i = 0; i < 2; i++) state.scenarios.push({ ...src, id: 'rg' + i, unit, journey: null, scenarioKind: 'regression', mode: 'max', title: 'An existing flow ' + (i + 1) + ' still holds', flow: 'flow.' + i, criteria: [], modeWhy: 'regression' });
  state.journeys.flatMap((j) => j.units).forEach((id, i) => {
    for (let k = 0; k <= (i % 3) + 3; k++) state.scenarios.push({ ...src, id: 'pc' + i + '-' + k, unit: id, journey: null, level: 'part', scenarioKind: 'happy', mode: 'max', title: 'Part ' + id + ' alone ' + (k + 1), flow: null, criteria: [], modeWhy: 'part on its own' });
  });
  return state;
}

export type Browser = Awaited<ReturnType<typeof chromium.launch>>;

/** A page on the tree for this state, its motion logged; TG_THROTTLE=6 slows its CPU like a busy CI runner. */
export async function treePage(browser: Browser, url: string, s: unknown, o: { width: number; scheme?: 'light' | 'dark'; reduce?: boolean; height?: number }) {
  const page = await browser.newPage({ viewport: { width: o.width, height: o.height ?? 1000 }, colorScheme: o.scheme ?? 'light', ...(o.reduce ? { reducedMotion: 'reduce' as const } : {}) });
  if (process.env.TG_THROTTLE && !o.reduce) { const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.TG_THROTTLE) }); }
  await page.addInitScript(logAnimations);
  await page.goto(url);
  await page.getByRole('button', { name: 'Discover', exact: true }).first().click();
  await page.getByTestId('grow').waitFor();
  await paintState(page, s);
  await page.getByTestId('grow-view-grove').click();
  await expect.poll(() => page.evaluate(() => Object.keys((0, eval)('gw').B?.pad ?? {}).length)).toBeGreaterThan(0);
  return page;
}

export const paintState = (page: import('playwright').Page, s: unknown) => page.evaluate(({ s, v }) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.state = s; w.gw.view = v; w.gw.saved = Date.now(); w.growPaint(); }, { s, v: growView(s as never) });

/** Until every motion the tree set going has ended, the wood has grown and every falling leaf is gone. */
export const settled = (page: import('playwright').Page) => page.waitForFunction(() => {
  const B = (0, eval)('gw').B, log: Map<Element, Animation[]> = (window as any).__an, end = (a: Animation) => Number(a.effect?.getComputedTiming().endTime ?? 0);
  // a fall is played as an Animation of its own, not through animate(), so it is read off the document; one not yet started is not over
  const live = document.getAnimations().filter((a) => { const e = a.effect as KeyframeEffect | null; return !!e?.target && B.svg.contains(e.target) && e.getTiming().iterations !== Infinity; });
  const ends = [...log.values()].flat().map((a) => Number(a.startTime ?? 0) + end(a)).concat(live.map((a) => (a.startTime === null ? Infinity : Number(a.startTime) + end(a))), B.grow.map((g: any) => g.t0 + g.ms));
  return performance.now() > Math.max(...ends) + 50 && !B.svg.querySelector('.gb-lf.cut');
}, null, { timeout: 30000 });

/** Held part way through a cut (each motion the cut set going, which the test listed in window.__cut, set to ms), every
 *  falling leaf against what it hangs from: its stalk, the tick across it and its twig, every copy of it, none showing more
 *  than the leaf itself, so nothing of it is left behind on the cushion as a dash while the leaf goes. The motion then runs on. */
export const stems = (ms: number) => {
  const B = (0, eval)('gw').B, out = { n: 0, held: 0, bad: [] as string[] };
  const bad = (what: string, v?: unknown) => out.bad.push(what + (v === undefined ? '' : ' ' + JSON.stringify(v)));
  const cut: Animation[] = ((window as any).__cut ?? []).filter((a: Animation) => a.playState !== 'finished' && a.playState !== 'idle');
  const was = cut.map((a) => a.currentTime);
  for (const a of cut) { a.pause(); a.currentTime = ms; }
  out.held = cut.length;
  const strength = (e: Element | null | undefined) => {
    if (!e) return 0;
    let o = 1; for (let n: Element | null = e; n && n !== B.svg; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden') return 0; o *= Number(c.opacity); }
    return o;
  };
  for (const id in B.leaf) {
    const el = B.leaf[id]; if (!el.classList.contains('cut')) continue;
    out.n++;
    const leaf = strength(el.__g.querySelector('.blade'));
    const parts: [string, Element | null][] = [['stalk', el.__g.querySelector('.pet')], ['tick', el.__nick], ...(((B.ltw ?? {})[id] ?? []) as Element[]).map((t, k) => ['twig ' + k, t] as [string, Element])];
    for (const [what, e] of parts) { const o = strength(e); if (o > leaf + 0.05) bad('leaf ' + id + ': its ' + what + ' stays as it goes', [+o.toFixed(2), +leaf.toFixed(2)]); }
  }
  cut.forEach((a, i) => { a.currentTime = was[i]!; a.play(); });
  return out;
};

/** A grow folded from a recorded discovery log: plotline-seats (two journeys, one scenario failed, Minimum) and tracegrove
 *  itself (two journeys through twelve parts, Max, nothing run yet). */
export const recordedGrow = (name: string) => {
  const s = freshGrow();
  for (const line of readFileSync(join(import.meta.dirname, '../fixtures', 'grow-logs', name), 'utf8').split('\n')) if (line.trim()) applyGrow(s, JSON.parse(line) as GrowEvent);
  return s;
};

/** What a previewed bigger mode would grow, as the tree ghosts it: the leaves on the journeys, the part checks on shoots
 *  (those a shoot's leaves do not show, by its count) and the existing flows as graft buds (those a swelling does not show,
 *  by the count bud it carries); each at about half strength with a dashed outline, and a ghost leaf never under a leaf
 *  that is drawn over it. */
export const ghosts = () => {
  const B = (0, eval)('gw').B, out = { journeys: 0, crown: 0, parts: 0, flows: 0, str: {} as Record<string, number>, bad: [] as string[] };
  const bad = (what: string, v?: unknown) => out.bad.push(what + (v === undefined ? '' : ' ' + JSON.stringify(v)));
  const seen = (e: Element) => { for (let n: Element | null = e; n && n !== B.svg; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden') return false; } return e.getBoundingClientRect().width > 0; };
  const strength = (e: Element) => { let o = 1; for (let n: Element | null = e; n && n !== B.svg; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; };
  const look = (mark: Element | null, what: string) => {
    if (!mark) return bad(what + ' ghost has no outline');
    const o = strength(mark), c = getComputedStyle(mark);
    out.str[what] = +o.toFixed(2);
    if (o < 0.38 || o > 0.52) bad(what + ' ghosted at', +o.toFixed(2));
    if (c.stroke === 'none' || c.strokeDasharray === 'none' || Number(c.strokeOpacity) < 0.9) bad(what + ' ghost without a dashed outline', [c.stroke, c.strokeDasharray]);
  };
  // a leaf drawn over a ghost leaf's middle hides it: the ghost is not there to be counted
  const drawn = (Array.from(B.svg.querySelectorAll('.gb-lf:not(.pv-add):not(.gone)')) as Element[]).filter((e) => seen(e) && strength(e.querySelector('.blade') ?? e) > 0.25);
  const under = (e: Element) => {
    const r = e.querySelector('.blade')!.getBoundingClientRect(), at = new DOMPoint(r.left + r.width / 2, r.top + r.height / 2);
    return drawn.find((q) => q !== e && !!(e.compareDocumentPosition(q) & Node.DOCUMENT_POSITION_FOLLOWING) && (Array.from(q.querySelectorAll('.blade')) as SVGGeometryElement[]).some((b) => {
      const m = b.getScreenCTM(); return !!m && getComputedStyle(b).display !== 'none' && b.isPointInFill(at.matrixTransform(m.inverse()));
    }));
  };
  for (const e of Array.from(B.svg.querySelectorAll('.gb-lf.pv-add:not(.bud)')) as Element[]) if (seen(e)) {
    const q = under(e); if (q) { bad('leaf ' + e.getAttribute('data-k') + ' ghosted under ' + q.getAttribute('data-k')); continue; }
    out.journeys++; if (B.pad[(e as any).__p]?.crown) out.crown++; look(e.querySelector('.blade'), 'leaf ' + e.getAttribute('data-k'));
  }
  for (const g of new Set(Object.values(B.shoots ?? {})) as Set<any>) {
    if (!seen(g.g) || !g.g.classList.contains('pv-add')) continue;
    const lv = (Array.from(g.fl.querySelectorAll('.gb-lf.bud.pv-add')) as Element[]).filter(seen);
    for (const e of lv) look(e.querySelector('.blade'), 'part check ' + e.getAttribute('data-k'));
    const tag = g.ctag && getComputedStyle(g.ctag).display !== 'none' ? Number(String(g.cnt.textContent).replace('+', '')) || 0 : Number((lv.at(-1)?.getAttribute('aria-label') ?? '').match(/and (\d+) more checks/)?.[1] ?? 0);
    if (lv.length + tag !== g.list.length) bad('a shoot ghosts fewer checks than it holds', [g.kid, lv.length, tag, g.list.length]);
    out.parts += lv.length + tag;
  }
  for (const e of Array.from(B.svg.querySelectorAll('.gb-gr.pv-add')) as Element[]) {
    const sw = e.querySelector('.gsw'); if (!seen(e) || !sw || !seen(sw)) continue;
    const tag = e.querySelector('.shtag .shn'), more = tag && seen(tag) ? Number(String(tag.textContent).replace('+', '')) || 0 : 0;
    out.flows += 1 + more; look(e.querySelector('.gring'), 'existing flow ' + e.getAttribute('data-k'));
  }
  return out;
};

/** Every branch and branchlet that carries a cushion ends inside it, its round end too, as the cushions stand. */
export const ends = () => {
  const B = (0, eval)('gw').B, out = { n: 0, forks: 0, off: 0, bad: [] as string[] };
  const chk = (P: any, pid: string, p: number[][], w: number, what: string) => {
    const n = p.length - 1, e = p[n]!, q = p[Math.max(0, n - 2)]!, m = Math.hypot(e[0]! - q[0]!, e[1]! - q[1]!) || 1, t = [(e[0]! - q[0]!) / m, (e[1]! - q[1]!) / m], nr = [-t[1]!, t[0]!], r = w / 2;
    const at = [e, [e[0]! + t[0]! * r, e[1]! + t[1]! * r], [e[0]! + nr[0]! * r, e[1]! + nr[1]! * r], [e[0]! - nr[0]! * r, e[1]! - nr[1]! * r]];
    out.n++;
    if (at.some((c) => !P.mk.isPointInFill(new DOMPoint(c[0], c[1])))) out.bad.push(pid + ' ' + what + ' ends outside its cushion ' + JSON.stringify(e.map(Math.round)));
  };
  for (const pid in B.pad) {
    const P = B.pad[pid]; if (P.jg.classList.contains('pruned') || getComputedStyle(P.jg).display === 'none') continue;
    if (P.rt.br) chk(P, pid, P.rt.br, P.b.w[P.b.w.length - 1], 'branch');
    // the twigs a cushion is lifted on end inside it, and go with it when a mode keeps none of its leaves
    for (const e of Array.from(P.jg.querySelectorAll('path.tw.fk')) as any[]) {
      const gone = P.cu[e.__k].el.classList.contains('off');
      out.forks++; if (gone) out.off++;
      if (gone !== e.classList.contains('off')) out.bad.push(pid + ' cushion ' + e.__k + (gone ? ' gone, its twig left standing' : ' kept, its twig gone'));
      else if (gone && ((e.__also ?? []) as Element[]).some((x) => x.isConnected)) out.bad.push(pid + ' cushion ' + e.__k + ' gone, its twig\'s bark left standing');
      else if (!gone) chk(P, pid, e.__pts, 1, 'twig');
    }
    const done = new Set<unknown>(); for (const id in P.rt.lt) { const c = P.rt.lt[id].c; if (c && !done.has(c.pts[0] + '')) { done.add(c.pts[0] + ''); chk(P, pid, c.pts, 2.4, 'branchlet'); } }
  }
  return out;
};

/** The colours at some points of a captured image, decoded in a page of its own. */
export async function pixels(browser: Browser, b64: string, at: number[][], mime = 'image/png') {
  const p = await browser.newPage();
  try {
    return await p.evaluate(async ({ b64, at, mime }) => {
      const im = new Image(); im.src = 'data:' + mime + ';base64,' + b64; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d')!; x.drawImage(im, 0, 0);
      return at.map(([px, py]) => Array.from(x.getImageData(Math.round(px!), Math.round(py!), 1, 1).data.slice(0, 3)));
    }, { b64, at, mime });
  } finally { await p.close(); }
}

/** In the page that grows: on every animation frame where the tree moved or was rebuilt, a snapshot of its geometry, kept
 *  with a frame count shown as four blocks of pure colour in the corner, so a captured image says which frame's DOM it
 *  shows; and the wood revealed so far, summed over every piece, which never goes down. */
export const recorder = () => {
  const w = window as any; w.__snaps = []; w.__drop = []; w.__frames = []; let last = '', lastLen = -1, lastN = -1, c = 0;
  const box = (r: DOMRect, p = 0) => [r.left - p, r.top - p, r.right + p, r.bottom + p];
  const own = (e: any) => e.__pts && !e.closest('.roots, .rootsx, .rt, .nbf, .jn');
  const snap = () => {
    const g = (0, eval)('gw'), B = g && g.B; if (!B || !B.svg || !B.svg.isConnected) return;
    const r = B.svg.getBoundingClientRect(); if (r.width < 50) return;
    const key = g.gbN + '|' + [r.left, r.top, r.width, r.height].map(Math.round).join(',') + '|' + B.svg.querySelectorAll('text').length;
    if (key === last) return; last = key;
    const M = B.svg.getScreenCTM(), sc = Math.hypot(M.a, M.b), P = (q: number[]) => [M.a * q[0]! + M.c * q[1]! + M.e, M.b * q[0]! + M.d * q[1]! + M.f];
    const wood = [...B.svg.querySelectorAll('path.w')].filter(own).map((e: any) => ({ k: e.getAttribute('class') + ':' + e.__pts.length, pts: e.__pts.map(P), hw: e.__w.map((v: number) => v * sc / 2), r: e.__r ? { t0: e.__r.t0, ms: e.__r.ms, f0: e.__r.f0 } : null }));
    const all = (q: string, p: number) => [...B.svg.querySelectorAll(q)].map((e: Element) => box(e.getBoundingClientRect(), p));
    w.__snaps.push({ N: g.gbN, svg: box(r), wood, ex: all('text, .lbl, .badge, .ptag .tag, .shtag, .tailg, .vein, .heal, .cutmk', 1.5), key: all('.kpip.key:not(.none)', 1.5), kn: all('.kn', 2), pads: all('.pad, .gb-lf, .budg', 1), pot: box(B.svg.querySelector('.pots').getBoundingClientRect()) });
  };
  const revealed = (ts: number) => {
    const g = (0, eval)('gw'), B = g && g.B; if (!B || !B.svg || !B.svg.isConnected) return; let L = 0;
    for (const e of B.svg.querySelectorAll('path.w') as any) {
      if (!own(e)) continue; const P = e.__pts; let T = 0; for (let i = 1; i < P.length; i++) T += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      const q = e.__r; let f = 1; if (q) { const u = Math.max(0, Math.min(1, (ts - q.t0) / q.ms)); f = q.f0 + (1 - q.f0) * (1 - Math.pow(1 - u, 2.2)); } L += f * T;
    }
    if (lastLen >= 0 && L < lastLen - 15) w.__drop.push({ t: ts, from: Math.round(lastLen), to: Math.round(L), N: g.gbN, was: lastN }); lastLen = L; lastN = g.gbN;
  };
  const st = document.createElement('div'); st.style.cssText = 'position:fixed;left:0;top:0;width:32px;height:8px;z-index:2147483647;display:flex;pointer-events:none';
  const bl = [0, 1, 2, 3].map(() => { const d = document.createElement('div'); d.style.cssText = 'width:8px;height:8px'; st.append(d); return d; }); document.body.append(st);
  const tick = (ts: number) => {
    try { snap(); revealed(ts); } catch (e) { w.__snapErr = String(e); }
    c = (c + 1) % 4096; bl.forEach((d, i) => { const v = (c >> (3 * i)) & 7; d.style.background = 'rgb(' + [v & 1, (v >> 1) & 1, (v >> 2) & 1].map((q) => q * 255).join(',') + ')'; });
    w.__frames.push([c, performance.timeOrigin + performance.now(), w.__snaps.length - 1, ts]); requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

/** In a page of its own: one captured frame, its count read from the corner, or checked against the snapshot of the frame
 *  it shows: nothing floats free of the tree, and the wood the clock says has grown shows as wood along its centre line,
 *  with no hole, seam or pale core. */
export const inspect = async ({ b64, snap, at }: { b64: string; snap: any; at?: number }) => {
  const im = new Image(); im.src = 'data:image/jpeg;base64,' + b64; await im.decode();
  const W = im.width, H = im.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true })!; cx.drawImage(im, 0, 0); const D = cx.getImageData(0, 0, W, H).data;
  if (!snap) { let c = 0; for (let i = 0; i < 4; i++) { const o = (4 * W + 8 * i + 4) * 4, v = (D[o]! > 127 ? 1 : 0) | (D[o + 1]! > 127 ? 2 : 0) | (D[o + 2]! > 127 ? 4 : 0); c |= v << (3 * i); } return { c }; }
  const s = snap, X = (x: number) => Math.round(x), Y = (y: number) => Math.round(y);
  const x0 = Math.max(0, X(s.svg[0])), y0 = Math.max(0, Y(s.svg[1])), x1 = Math.min(W, X(s.svg[2])), y1 = Math.min(H, Y(s.svg[3]));
  const w = x1 - x0, h = y1 - y0; if (w < 20 || h < 20) return { skip: true };
  // the ground: the commonest colour along the region's top row
  const cnt = new Map<string, number>(); for (let x = x0; x < x1; x += 2) { const o = (y0 * W + x) * 4, k = (D[o]! >> 3) + ',' + (D[o + 1]! >> 3) + ',' + (D[o + 2]! >> 3); cnt.set(k, (cnt.get(k) ?? 0) + 1); }
  const bk = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]![0].split(',').map((v) => +v * 8 + 4);
  const dist = (x: number, y: number) => { const o = (y * W + x) * 4; return Math.abs(D[o]! - bk[0]!) + Math.abs(D[o + 1]! - bk[1]!) + Math.abs(D[o + 2]! - bk[2]!); };
  const ink = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) ink[y * w + x] = dist(x + x0, y + y0) > 30 ? 1 : 0;
  const inBox = (px: number, py: number, b: number[]) => px >= X(b[0]!) && px <= X(b[2]!) && py >= Y(b[1]!) && py <= Y(b[3]!);
  // (a pip's row in the key is a label beside the tree, as a journey's badge is; it is tested below never to sit on the wood)
  for (const b of [...s.ex, ...s.key]) { const a0 = Math.max(x0, X(b[0])), a1 = Math.min(x1, X(b[2])), c0 = Math.max(y0, Y(b[1])), c1 = Math.min(y1, Y(b[3])); for (let y = c0; y < c1; y++) for (let x = a0; x < a1; x++) ink[(y - y0) * w + x - x0] = 0; }
  // a hairline gap of a pixel closed: a dashed or anti-aliased edge is one mark, a knot a body-width off its wood is not
  const dil = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < h && xx >= 0 && xx < w) dil[yy * w + xx] = 1; }
  const lab = new Int32Array(w * h), floating: number[][] = []; let n = 0; const st: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (!dil[i] || lab[i]) continue; n++; let area = 0, pot = false; const bb = [1e9, 1e9, -1, -1]; lab[i] = n; st.push(i);
    while (st.length) {
      const j = st.pop()!, x = j % w, y = (j - x) / w; if (ink[j]) area++; bb[0] = Math.min(bb[0]!, x); bb[1] = Math.min(bb[1]!, y); bb[2] = Math.max(bb[2]!, x); bb[3] = Math.max(bb[3]!, y);
      if (!pot && inBox(x + x0, y + y0, s.pot)) pot = true;
      for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]) if (k >= 0 && dil[k] && !lab[k]) { lab[k] = n; st.push(k); }
    }
    if (!pot && area >= 8) floating.push([bb[0]! + x0, bb[1]! + y0, bb[2]! + x0, bb[3]! + y0, area]);
  }
  // along each piece of wood from its base: what the clock says has grown (less its round cap) shows as wood, never ground
  const holes: unknown[] = [];
  for (const p of s.wood) {
    const smp: number[][] = []; for (let i = 1; i < p.pts.length; i++) { const a = p.pts[i - 1], b = p.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(L / 3)); for (let k = 0; k < m; k++) smp.push([a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m, p.hw[i - 1]]); }
    for (const q of smp) if (s.key.some((b: number[]) => q[0]! + q[2]! > b[0]! && q[0]! - q[2]! < b[2]! && q[1]! + q[2]! > b[1]! && q[1]! - q[2]! < b[3]!)) { holes.push({ k: p.k, key: 'a row of the key on the wood', at: q.slice(0, 2).map(Math.round) }); break; }
    const cls = smp.map(([x, y, hw]) => {
      if (hw! < 1.6) return 's'; const px = X(x!), py = Y(y!); if (px < x0 + 1 || py < y0 + 1 || px >= x1 - 1 || py >= y1 - 1) return 's';
      if (s.ex.some((b: number[]) => inBox(px, py, b)) || s.kn.some((b: number[]) => inBox(px, py, b)) || s.pads.some((b: number[]) => inBox(px, py, b))) return 's';
      let d = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) d += dist(px + dx, py + dy); return d / 9 > 40 ? 'w' : '.';
    });
    // (wood seen past what the clock has grown is another piece's, crossing this one's line: a branch's base on a trunk still growing)
    const u = at !== undefined && p.r ? Math.max(0, Math.min(1, (at - p.r.t0) / p.r.ms)) : 1, fe = p.r && at !== undefined ? p.r.f0 + (1 - p.r.f0) * (1 - Math.pow(1 - u, 2.2)) : 1, grown = Math.ceil(fe * cls.length);
    if (at !== undefined && p.r) {
      const m = Math.floor(fe * cls.length) - 4; let gap = 0;
      for (let i = 0; i < m; i++) { if (cls[i] === '.') { if (++gap >= 2) { holes.push({ k: p.k, lag: +fe.toFixed(2), at: smp[i]!.slice(0, 2).map(Math.round), seq: cls.join('') }); break; } } else gap = 0; }
    }
    let end = -1, run = 0; for (let i = 0; i < grown; i++) { if (cls[i] === 'w') { end = i; run = 0; } else if (cls[i] === '.') { run++; if (run >= 4 && end >= 0) break; } }
    for (let i = 0; i < end; i++) if (cls[i] === '.') { holes.push({ k: p.k, at: smp[i]!.slice(0, 2).map(Math.round), seq: cls.join('') }); break; }
  }
  return { floating, holes };
};
