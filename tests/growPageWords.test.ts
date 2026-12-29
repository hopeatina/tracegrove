import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { applyGrow, growView, type GrowEvent } from '../src/authoring/growState.ts';
import { startUi } from '../src/authoring/ui.ts';
import { explain, servers, temp, grownWithFailure, claims, growPage, ground, footOk, folded, recorded, tip } from './support/growPage.ts';

describe('Grow page: words, key and pot', () => {
  it('says where a failed scenario broke before what it checks, in every card and row, and moves a route out of a title', async () => {
    const { dir, state, failed, routed, why } = await grownWithFailure();
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
      await page.goto(server.url);
      await page.getByRole('button', { name: 'Discover', exact: true }).first().click();
      await page.getByTestId('grow').waitFor();
      await page.evaluate(({ s, v }) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.state = s; w.gw.view = v; w.gw.saved = Date.now(); w.growPaint(); }, { s: state, v: growView(state) });
      const ins = page.getByTestId('grow-inspector');
      const step = why.slice(0, why.indexOf(': '));
      // At rest the verdict says what broke, not the claim the scenario makes; the inspector stays empty until something is selected.
      const verdict = page.getByTestId('grow-verdict');
      await expect.poll(() => verdict.textContent()).toContain('failed: ' + why.slice(why.indexOf(': ') + 2));
      expect(await verdict.textContent()).not.toContain(failed.proves);
      expect(await ins.count()).toBe(0);
      const check = async () => {
        const found = await page.evaluate(claims, failed.proves);
        expect(found.length).toBeGreaterThan(0);
        for (const c of found) { expect(c.broke).toBeGreaterThanOrEqual(0); expect(c.broke).toBeLessThan(c.at); expect(c.before).toBe('What it checks'); }
      };
      // Pinned from the tree, the inspector holds the scenario's card.
      await page.evaluate((id) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = 's:' + id; w.gw.pinList = null; w.growPaint(); }, failed.id);
      await expect.poll(() => ins.textContent()).toContain('Broke at check “' + step + '”: ');
      await check();
      // Chosen in the Journeys card, the row opens in place, and the inspector keeps only its journey.
      await page.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = null; w.growPaint(); });
      await page.locator('[data-testid="grow-scenarios"] .gb-ols[data-sid="' + failed.id + '"]').click();
      await check();
      expect(await ins.textContent()).toContain('Its journey');
      // The Outline opens it in place too.
      await page.getByTestId('grow-view-outline').click();
      await check();
      // A title that leads with its route reads as what happens, the route on a line of its own.
      const row = page.locator('[data-testid="grow-outline"] .gb-ols[data-sid="' + routed.id + '"] .t');
      expect(await row.textContent()).toBe('A partial refund is turned awayvia POST /refunds');
      // One set of words for where a leaf sits: the tree's own.
      const text = await page.getByTestId('grow').textContent();
      for (const old of ['what it must refuse', 'and must fail safely', 'End to end through']) expect(text).not.toContain(old);
    } finally { await browser.close(); }
  }, 60000);

  it('wraps every legend item inside the legend on a phone, so no mark or word runs past its edge', async () => {
    const { dir, state } = await grownWithFailure();
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const width of [390, 360]) {
        const page = await browser.newPage({ viewport: { width, height: 844 } });
        await page.goto(server.url);
        await page.getByRole('button', { name: 'Discover', exact: true }).first().click();
        await page.getByTestId('grow').waitFor();
        await page.evaluate(({ s, v }) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.state = s; w.gw.view = v; w.gw.saved = Date.now(); w.growPaint(); }, { s: state, v: growView(state) });
        await page.getByTestId('grow-view-grove').click();
        await explain(page);
        const legend = page.locator('[data-testid="grow"] .gw-legend');
        await expect.poll(() => legend.locator('.gw-li').count()).toBeGreaterThan(8);
        // Each item's right edge, its box or the ink of its words (a word that cannot wrap spills past its box), against the
        // right edge of the legend's content box.
        const fit = await legend.evaluate((el) => {
          const cs = getComputedStyle(el);
          const edge = el.getBoundingClientRect().right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
          const items = Array.from(el.querySelectorAll('.gw-li')).map((li) => {
            const range = document.createRange(); range.selectNodeContents(li);
            const right = Math.max(li.getBoundingClientRect().right, range.getBoundingClientRect().right, ...Array.from(li.children).map((c) => c.getBoundingClientRect().right));
            return { text: li.textContent ?? '', over: right - edge };
          });
          return { items, scroll: el.scrollWidth - el.clientWidth, page: document.documentElement.scrollWidth - window.innerWidth };
        });
        for (const item of fit.items) expect(item.over, width + 'px: ' + item.text).toBeLessThanOrEqual(0.5);
        expect(fit.items.map((x) => x.text)).toContain('over the rim: a service outside');
        expect(fit.scroll).toBeLessThanOrEqual(0);
        expect(fit.page).toBeLessThanOrEqual(0);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 60000);

  it('says what a part is checked by in one set of words: the inspector, the knot’s card and the Outline agree, and flows are never part checks', async () => {
    const { dir, state } = await grownWithFailure();
    // A part on a journey with its own checks and existing flows through it, all grown by Max only.
    const unit = state.journeys[0]!.units.find((id) => !state.units.find((u) => u.id === id)!.root)!;
    const own = state.scenarios.filter((x) => x.unit === unit && x.level === 'part' && x.mode === 'max');
    for (const [i, kind] of (['regression', 'regression', own.length ? null : 'edge'] as const).entries()) {
      if (!kind) continue;
      applyGrow(state, { v: 'tracegrove.discovery-event/v1', seq: state.last + 1, ms: state.ms, kind: 'scenario.drafted', scenario: 'extra-' + i, unit, scenarioKind: kind, mode: 'max', title: 'Existing flow ' + i + ' still works', proves: 'it still works', criteria: [], layers: ['api'], flow: null, variants: [], realKey: null, mockOnly: null, by: 'rules', ext: [], journey: null, level: 'part' } as GrowEvent);
    }
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await growPage(browser, server.url, state, 1440);
      const counts = await page.evaluate((id) => { const w = (0, eval)('({ gw })'); const list = w.gw.M.buds[id] || []; return { all: list.length, reg: list.filter((x: { scenarioKind: string }) => x.scenarioKind === 'regression').length }; }, unit);
      expect(counts.reg).toBe(2);
      expect(counts.all - counts.reg).toBeGreaterThan(0);
      // The inspector pinned on the part: one line, led by the mode that grows them, each kind counted under its own name.
      await page.evaluate((id) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = 'u:' + id; w.growPaint(); }, unit);
      const line = (await page.getByTestId('grow-own-line').textContent())!;
      const own2 = counts.all - counts.reg;
      expect(line).toBe(`${counts.all} in Max · ${own2} part check${own2 === 1 ? '' : 's'} · 2 existing flows`);
      expect(await page.getByTestId('grow-inspector').textContent()).not.toContain(`${counts.all} part check`);
      expect(await page.getByTestId('grow-inspector').textContent()).toContain('Part checks and existing flows');
      // The knot's card on the tree says the same.
      const card = await page.evaluate((id) => { const w = (0, eval)('({ gw, gbTip })'); w.gw.pinned = null; w.gbTip('u:' + id, w.gw.B.knot[id]); const st = document.querySelector('.gb-tip .st.own'); return st ? st.textContent : null; }, unit);
      expect(card).toBe(line);
      // The Outline's rows for the part, one per kind, use the same words, and add up to the same count.
      await page.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = null; w.gw.tree = 'outline'; w.gw.open = { own: true, reg: true }; w.growPaint(); });
      const label = state.units.find((u) => u.id === unit)!.label;
      const rows = await page.evaluate((name) => Array.from(document.querySelectorAll('[data-testid="grow-outline"] .gb-bpf > summary'))
        .filter((s) => s.querySelector('.pn')?.textContent === name).map((s) => s.querySelector('.gw-facts .tk')?.textContent ?? ''), label);
      expect(rows).toEqual([`${own2} part check${own2 === 1 ? '' : 's'}`, '2 existing flows']);
      expect(line).toBe(`${counts.all} in Max · ` + rows.join(' · '));
      // In Max, which runs them, the inspector lists each as a row under its kind, never as text.
      const max = { ...state, mode: 'max' as const, modeBy: 'you' as const, asked: false };
      await page.evaluate(({ id, s, v }) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.state = s; w.gw.view = v; w.gw.tree = 'grove'; w.gw.pinned = 'u:' + id; w.growPaint(); }, { id: unit, s: max, v: growView(max) });
      const ins = page.getByTestId('grow-inspector');
      expect(await ins.textContent()).not.toContain('[object');
      expect(await ins.locator('.gb-sub').allTextContents()).toEqual(['Part checks', 'Existing flows']);
      const titles: string[] = await page.evaluate((id) => ((0, eval)('gw').M.buds[id] || []).map((x: { title: string }) => x.title), unit);
      const listed = await ins.locator('.gb-ols').allTextContents();
      expect(titles.filter((t) => !listed.some((r) => r.startsWith(t)))).toEqual([]);
      expect(titles.length).toBe(counts.all);
      await page.close();
    } finally { await browser.close(); }
  }, 60000);

  it('starts each later line of a wrapped path with its arrow, never ends a line on one, and lines it up with the first, in the inspector, the cards and the Outline', async () => {
    const { dir, state } = await grownWithFailure();
    // A journey long enough to wrap in the panel and on a phone: its path crosses more parts, one with a long file path.
    const j = state.journeys[0]!;
    for (const [i, label] of ['RefundPanel.jsx', 'web/components/refunds/RefundDialog.jsx', 'validate.ts', 'ledger.ts', 'GET /orders/:id', 'refunds.mjs'].entries()) {
      applyGrow(state, { v: 'tracegrove.discovery-event/v1', seq: state.last + 1, ms: state.ms, kind: 'unit.found', unit: 'hop' + i, label, unitKind: 'module', loc: 'src/' + label + ':1', root: false, layer: 'api', parent: null } as GrowEvent);
      j.units.splice(1, 0, 'hop' + i);
    }
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const width of [1440, 390]) {
        const page = await growPage(browser, server.url, state, width);
        const check = async (where: string, sel: string) => {
          const paths = await page.evaluate((sel) => Array.from(document.querySelectorAll(sel)).filter((p) => (p as HTMLElement).offsetParent !== null).map((p) => {
            const hops = Array.from(p.children) as HTMLElement[];
            const first = hops[0]!.getBoundingClientRect();
            return hops.map((hop, i) => {
              const r = hop.getBoundingClientRect(), prev = i ? hops[i - 1]!.getBoundingClientRect() : null, label = hop.lastElementChild as HTMLElement | null;
              const lr = label ? label.getClientRects()[0]! : r, arrow = getComputedStyle(hop, '::before').content;
              return { i, arrow: arrow.includes('›'), inText: (hop.textContent ?? '').includes('›'), lineStart: !!prev && r.top > prev.top + 4, left: r.left - first.left, labelIn: lr.left - r.left, sameLine: Math.abs(lr.top - r.top) < 6, text: hop.textContent };
            });
          }), sel);
          expect(paths.length, where).toBeGreaterThan(0);
          let wrapped = 0;
          for (const hops of paths) for (const hop of hops) {
            // Every hop but the first is led by its arrow, drawn before its name and on its name's line; none carries one after it.
            expect(hop.arrow, where + ': ' + hop.text).toBe(hop.i > 0);
            expect(hop.inText, where + ': ' + hop.text).toBe(false);
            expect(hop.sameLine, where + ': ' + hop.text).toBe(true);
            // A hop that starts a later line starts at the first hop's left edge, its arrow first, so no line ends on an arrow.
            if (hop.lineStart) { wrapped++; expect(Math.abs(hop.left), where + ': ' + hop.text).toBeLessThanOrEqual(2); expect(hop.labelIn, where + ': ' + hop.text).toBeGreaterThan(4); }
          }
          expect(wrapped, where).toBeGreaterThan(0);
        };
        // The inspector's journey, and the Journeys card below it.
        await page.evaluate((id) => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = 'j:' + id; w.gw.open = { ['j:' + id]: true }; w.growPaint(); }, j.id);
        await check(width + ' grove', '[data-testid="grow"] .gw-hp');
        // The card of a scenario on that journey, beside its leaf (on a phone, under the tree).
        const sid = state.scenarios.find((x) => x.journey === j.id && x.mode === 'min')!.id;
        await page.evaluate(([sid, phone]) => { const w = (0, eval)('({ gw, growPaint, gbTip })'); w.gw.pinned = phone ? 's:' + sid : null; w.growPaint();
          if (!phone) w.gbTip('s:' + sid, Array.from(w.gw.B.svg.querySelectorAll('[data-k]')).find((e) => (e as Element).getAttribute('data-k') === 's:' + sid)); }, [sid, width < 480] as const);
        await check(width + ' card', '.gb-tip .gw-hp');
        await page.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.pinned = null; w.gw.tree = 'outline'; w.growPaint(); });
        await check(width + ' outline', '[data-testid="grow"] .gw-hp');
        await page.close();
      }
    } finally { await browser.close(); }
  }, 90000);

  it('lays the key out as a grid whose columns line up, with a row for where a leaf sits on a one-journey tree too', async () => {
    const { dir, state } = await grownWithFailure();
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const width of [1440, 768, 390]) {
        const page = await growPage(browser, server.url, state, width);
        await explain(page);
        const rows = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="grow"] .gw-tree .gw-legend > .gw-lg')).map((row) => ({
          head: row.querySelector(':scope > .lh')?.textContent ?? '',
          lefts: Array.from(row.querySelectorAll(':scope > .lgi > *')).map((it) => Math.round(it.getBoundingClientRect().left)),
        })));
        expect(rows.map((r) => r.head).slice(0, 5), width + 'px').toEqual(['Where a leaf sits', 'Leaf', 'Route', 'Knot', 'Ground']);
        // Every item starts on one of the same few edges, whichever row it is in.
        const edges = [...new Set(rows.flatMap((r) => r.lefts))].sort((a, b) => a - b);
        const widest = Math.max(...rows.map((r) => new Set(r.lefts).size));
        expect(edges.length, width + 'px: ' + edges.join(',')).toBeLessThanOrEqual(widest);
        // The arithmetic sentence is gone: what the mode pruned is a table of the modes.
        const text = (await page.locator('[data-testid="grow"] .gw-tree').textContent())!;
        expect(text).not.toMatch(/keeps \d+ of the \d+ drafted\. Pruned by/);
        expect(await page.locator('[data-testid="grow"] .gw-legend table.gw-cmp th.is-chosen').count()).toBe(1);
        // Its mode headers fit their columns at every width, so no two run together.
        const heads = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="grow"] .gw-legend table.gw-cmp th[data-m]')).map((th) => {
          const shown = Array.from(th.children).filter((c) => (c as HTMLElement).offsetWidth > 1) as HTMLElement[];
          return { text: shown.map((c) => c.textContent).join(''), fits: shown.every((c) => c.getBoundingClientRect().right <= th.getBoundingClientRect().right - 2) };
        }));
        expect(heads.map((x) => x.text), width + 'px').toEqual(['Min', 'Std', 'Max']);
        expect(heads.every((x) => x.fits), width + 'px').toBe(true);
        await page.close();
      }
      // A tree of one journey keeps the row, in the words that fit it: its guards and failures grow as branches of their own.
      const one = structuredClone(state);
      one.journeys = one.journeys.slice(0, 1);
      for (const x of one.scenarios) if (x.journey && x.journey !== one.journeys[0]!.id) x.journey = one.journeys[0]!.id;
      const page = await growPage(browser, server.url, one, 1440);
      await explain(page);
      const where = page.locator('[data-testid="grow"] .gw-tree .gw-legend .gw-lg.where');
      expect(await where.locator('.lh').textContent()).toBe('Where a leaf sits');
      expect(await where.textContent()).toContain('happy path, on the crown');
      await page.close();
    } finally { await browser.close(); }
  }, 90000);

  it('says Tap where a finger works the page and Point at where a mouse does, and previews every mode card alike', async () => {
    const { dir, state } = await grownWithFailure();
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      const mouse = await growPage(browser, server.url, state, 1440);
      expect(await mouse.getByTestId('grow-mode-preview').textContent()).toMatch(/^Point at another mode/);
      // The card previewed after the choice looks as the card previewed before it.
      // the look once its transition has run, however late a busy page starts it
      const ring = async (id: string) => { await mouse.getByTestId('grow-mode-' + id).focus(); await mouse.waitForTimeout(400); return mouse.getByTestId('grow-mode-' + id).evaluate(async (b) => { void getComputedStyle(b).boxShadow; await Promise.all(b.getAnimations().map((a) => a.finished.catch(() => null))); return { pv: b.classList.contains('pv'), shadow: getComputedStyle(b).boxShadow, edge: getComputedStyle(b).borderTopStyle + ' ' + getComputedStyle(b).borderTopColor }; }); };
      const after = await ring('max');
      expect(after.pv).toBe(true);
      await mouse.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.state.modeBy = null; w.gw.state.asked = true; w.gw.preview = null; w.growPaint(); });
      expect(await mouse.getByTestId('grow-mode-hint').textContent()).toBe('Choose how much to prove. Tracing is done; nothing runs until you pick.');
      expect(await ring('std')).toEqual(after);
      // the recommended card too, while it is previewed
      expect(await ring('min')).toEqual(after);
      await mouse.close();
      const finger = await growPage(browser, server.url, state, 390, true);
      expect(await finger.getByTestId('grow-mode-preview').textContent()).toMatch(/^Tap another mode/);
      expect(await finger.getByTestId('grow').textContent()).not.toContain('Point at');
      await finger.close();
    } finally { await browser.close(); }
  }, 60000);

  it('roots the tree in its pot: buttress roots that taper into the soil, a service named outside the rim on its side at every width, an unused store sunk with a one-line dashed tag, and the whole repo name on the seal', async () => {
    const { dir, state } = await grownWithFailure();
    const service = state.units.find((u) => u.root && u.layer === 'ext')!;
    expect(service).toBeTruthy();
    if (!state.stops.some((x) => x.unit === service.id)) applyGrow(state, { v: 'tracegrove.discovery-event/v1', seq: state.last + 1, ms: state.ms, kind: 'trace.stopped', unit: service.id, at: service.loc, why: 'the call leaves the repo' } as GrowEvent);
    // A table the change adds that no journey reads or writes.
    applyGrow(state, { v: 'tracegrove.discovery-event/v1', seq: state.last + 1, ms: state.ms, kind: 'unit.found', unit: 'seats', label: 'seats table', unitKind: 'table', loc: 'db/seats.sql:1', root: true, layer: 'data', parent: null } as GrowEvent);
    const repoName = dir.split(/[\\/]/).pop()!;
    const server = await startUi({ dir, port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const width of [1440, 1024, 768, 390]) {
        const page = await growPage(browser, server.url, state, width, width < 500);
        await page.waitForTimeout(2500);
        const g = await page.evaluate(ground);
        const at = width + 'px';
        // 4 or 5 buttress roots per tree, each thick where it leaves the trunk, out to six to nine tenths of the pot's
        // half-length and never past about one and a half base widths, thinning to a hair; the trunk flared over them.
        footOk(g, at);
        // The service is named where its root crosses the rim, outside the pot on that side; "trace stops" is a label of its own
        // by the end of the tail.
        expect(g.ext, at).toHaveLength(1);
        const [root] = g.ext;
        const side = root!.wood.l < g.lip.l - .5 ? -1 : root!.wood.r > g.lip.r + .5 ? 1 : 0;
        expect(side, at).not.toBe(0);
        expect(root!.names.map((x: { text: string | null }) => x.text), at).toEqual([service.label]);
        const name = root!.names[0]!;
        if (side < 0) expect(name.r, at).toBeLessThanOrEqual(g.lip.l); else expect(name.l, at).toBeGreaterThanOrEqual(g.lip.r);
        expect(name.cy, at).toBeGreaterThan(g.lip.t - 4);
        expect(name.cy, at).toBeLessThan(g.foot.t);
        expect(root!.stops.map((x: { text: string | null }) => x.text), at).toEqual(['trace stops']);
        const stop = root!.stops[0]!, end = root!.end!;
        expect(Math.min(Math.abs(stop.l - end.r), Math.abs(stop.r - end.l)), at).toBeLessThan(8);
        expect(Math.abs(stop.cy - end.cy), at).toBeLessThan(8);
        // The unused store: a stub sunk to half its depth in the soil, its tag one line inside a dashed border, staked beside
        // the cut face.
        expect(g.loose, at).toBeTruthy();
        const { tags, rect, dash, stake, cut } = g.loose!;
        expect(tags, at).toHaveLength(1);
        expect(tags[0]!.text, at).toMatch(/^seats(?: table|…)? · unused$/);
        if (width >= 768) expect(tags[0]!.text, at).toBe('seats table · unused');
        expect(tags[0]!.lines, at).toBe(0);
        expect(tags[0]!.l, at).toBeGreaterThanOrEqual(rect.l);
        expect(tags[0]!.r, at).toBeLessThanOrEqual(rect.r);
        expect(dash, at).not.toBe('none');
        expect(Math.min(Math.abs(stake.cx - cut.l), Math.abs(stake.cx - cut.r)), at).toBeLessThanOrEqual(cut.w + 4);
        for (const dy of g.sunk) expect(Math.abs(dy), at).toBeLessThan(1.5);
        // ... and a root of its own, faded, running out from under the nebari seventy to ninety pixels past the foot, about
        // two fifths of it above the soil, its cut end standing out of it with the stake pushed into the cut face.
        const rt = g.root!;
        expect(rt.start, at).toBeLessThanOrEqual(1);
        expect(rt.past, at).toBeGreaterThanOrEqual(69.5);
        expect(rt.past, at).toBeLessThanOrEqual(90.5);
        expect(rt.shows, at).toBeGreaterThanOrEqual(.25);
        expect(rt.endTop, at).toBeLessThan(-1);
        expect(Math.hypot(rt.face[0]!, rt.face[1]!), at).toBeLessThan(.5);
        expect(Math.abs(stake.cx - rt.faceBox.cx), at).toBeLessThanOrEqual(rt.faceBox.w / 2);
        expect(rt.op, at).toBeGreaterThanOrEqual(.35);
        expect(rt.op, at).toBeLessThanOrEqual(.75);
        // Bare soil: no moss, which carries nothing.
        expect(g.moss, at).toBe(0);
        // The pot: a lip about four units deep standing out past the wall, of lighter clay than the body with a highlight along
        // its top, and walls that lean in, the bottom about ninety-six hundredths of the top.
        expect(g.pot.lipH, at).toBeGreaterThanOrEqual(4);
        expect(g.pot.over, at).toBeGreaterThan(1);
        expect(g.pot.taper, at).toBeGreaterThan(.93);
        expect(g.pot.taper, at).toBeLessThan(.975);
        expect(g.pot.hi, at).toBeGreaterThanOrEqual(.5);
        expect(g.pot.lipStop, at).not.toBe(g.pot.bodyStop);
        // The seal in the middle of the face, between the lip and the foot, at full strength.
        const sb = g.pot.sealBox!;
        expect(Math.abs(sb.cx - g.pot.body.cx), at).toBeLessThanOrEqual(1.5);
        expect(sb.t, at).toBeGreaterThan(g.lip.b);
        expect(sb.b, at).toBeLessThan(g.foot.t);
        expect(g.pot.sealOp, at).toBe(1);
        // The seal keeps the whole repo name, on one line or broken at a hyphen, every line inside the face.
        expect(g.seal.map((x: { text: string }) => x.text).join(''), at).toBe(repoName);
        for (const line of g.seal) expect(line.len, at + ': ' + line.text).toBeLessThanOrEqual(g.room + .5);
        await page.close();
      }
      // Pointed at, the service's route turns off the trunk along its root and ends there: nothing lit runs on below the soil.
      const page = await growPage(browser, server.url, state, 1440);
      await page.waitForTimeout(2500);
      const below = await page.evaluate((id) => {
        const w = (0, eval)('({ gw, gbLight })'); w.gw.hov = 'u:' + id; w.gbLight();
        const L = w.gw.B.L, sap = w.gw.B.sap as SVGPathElement, n = sap.getTotalLength(), pa = L.potC - L.potL / 2, pb = L.potC + L.potL / 2;
        let worst = -Infinity;
        for (let s = 0; s <= n; s += .5) { const p = sap.getPointAtLength(s); if (p.x > pa + 2 && p.x < pb - 2) worst = Math.max(worst, p.y - L.sy(p.x)); }
        return { n, worst };
      }, service.id);
      expect(below.n).toBeGreaterThan(0);
      expect(below.worst).toBeLessThanOrEqual(.5);
      // The Outline names it as its tag does.
      await page.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.tree = 'outline'; w.growPaint(); });
      const row = page.locator('[data-testid="grow-outline"] .gb-olr', { hasText: 'seats table' });
      expect(await row.locator('.t').evaluate((t) => t.firstChild!.textContent + (t.querySelector('.un')?.textContent ?? ''))).toBe('seats table · unused');
      expect(await row.locator('.fd').textContent()).toBe('Feeds no journey');
      // On a light page and a dark one the seal's letters stand at least three to one against the clay, and a service's root
      // over the rim at least three to one against the page.
      await page.evaluate(() => { const w = (0, eval)('({ gw, growPaint })'); w.gw.tree = 'grove'; w.growPaint(); });
      const colours = () => {
        const svg = document.querySelector('[data-testid="grow"] svg.gb[role=group]')!;
        const probe = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); probe.style.fill = 'var(--pot)'; svg.append(probe);
        const ext = svg.querySelector('.rt.dep.ext .w')!, bg = getComputedStyle(document.body).backgroundColor;
        const out = { pot: getComputedStyle(probe).fill, seal: getComputedStyle(svg.querySelector('.seal .sm')!).fill, extFill: getComputedStyle(ext).fill, extEdge: getComputedStyle(ext).stroke, bg }; probe.remove(); return out;
      };
      const light = await page.evaluate(colours);
      await page.emulateMedia({ colorScheme: 'dark' });
      const fills = await page.evaluate(colours);
      const lum = (css: string) => {
        const m = css.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/), n = css.match(/rgba?\((\d+), (\d+), (\d+)/);
        const c = m ? m.slice(1, 4).map(Number) : n!.slice(1, 4).map((x) => Number(x) / 255);
        const lin = c.map((x) => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
        return .2126 * lin[0]! + .7152 * lin[1]! + .0722 * lin[2]!;
      };
      const ratio = (a: string, b: string) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi! + .05) / (lo! + .05); };
      expect(ratio(fills.seal, fills.pot), JSON.stringify(fills)).toBeGreaterThanOrEqual(3);
      expect(ratio(light.seal, light.pot), JSON.stringify(light)).toBeGreaterThanOrEqual(3);
      expect(ratio(fills.extFill, fills.bg), JSON.stringify(fills)).toBeGreaterThanOrEqual(3);
      expect(ratio(fills.extEdge, fills.bg), JSON.stringify(fills)).toBeGreaterThanOrEqual(4.5);
      // A short project name carries its folder's too.
      const short = await page.evaluate(() => {
        const w = (0, eval)('({ gw, growPaint, state })'); w.state.config = { ...(w.state.config ?? {}), project: 'tg' }; w.gw.B.key = 'stale'; w.growPaint();
        return Array.from(document.querySelectorAll('[data-testid="grow"] svg.gb[role=group] .seal .sm')).map((t) => t.textContent).join('');
      });
      expect(short).toBe('tg · ' + repoName);
      await page.close();
    } finally { await browser.close(); }
  }, 120000);

  it('stands each recorded tree on a flared foot and radial surface roots, its trunk at least an eighth of its pot', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const name of ['plotline-seats.jsonl', 'tracegrove-max.jsonl']) for (const width of [1440, 768, 390]) {
        const page = await growPage(browser, server.url, folded(name), width, width < 500);
        await page.waitForTimeout(400);
        footOk(await page.evaluate(ground), name + ' ' + width + 'px');
        await page.close();
      }
    } finally { await browser.close(); }
  }, 60000);

  it('grows a small tree as a bonsai: a stout trunk tapering to a third of its foot, three or four radial roots with no store under it, and its canopy 55 to 65 hundredths of its height', async () => {
    // One journey through its first file only, with one happy path and one guard: the smallest tree with a branch, and no
    // dependency roots at all.
    const s = folded('plotline-seats.jsonl'), j = s.journeys[0]!, mine = s.scenarios.filter((x) => x.journey === j.id);
    s.journeys = [{ ...j, units: j.units.slice(0, 1) }];
    s.scenarios = [mine.find((x) => x.polarity === 'happy')!, mine.find((x) => x.polarity === 'guard')!];
    s.units = s.units.filter((u) => u.id === j.units[0]);
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const width of [1440, 390]) {
        const page = await growPage(browser, server.url, s, width, width < 500);
        await page.waitForTimeout(2500);
        const r = await page.evaluate(() => {
          const w = (0, eval)('({ gw })'), L = w.gw.B.L, T = L.trees[0], svg = w.gw.B.svg as SVGSVGElement;
          // the drawing's own units (the layout's): the cushions as drawn, and the soil at the trunk's foot
          const toSvg = (el: SVGGraphicsElement, x: number, y: number) => new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()!.inverse().multiply(el.getScreenCTM()!));
          const ys = Array.from(svg.querySelectorAll('.jg .pfill')).filter((e) => e.getBoundingClientRect().width > 0).flatMap((e) => { const b = (e as SVGGraphicsElement).getBBox(); return [toSvg(e as SVGGraphicsElement, b.x, b.y).y, toSvg(e as SVGGraphicsElement, b.x + b.width, b.y + b.height).y]; });
          const X = L.xs[0], soil = L.sy(X), top = Math.min(...ys), low = Math.max(...ys);
          const up = (y: number) => { let k = 0; while (k < T.tp.length - 1 && T.tp[k]![1]! > -y) k++; return T.tw[k]!; };
          const nebari = L.roots.filter((q: { id: string | null; tree: number }) => !q.id && q.tree === 0).map((q: { pts: number[][] }) => Math.abs(q.pts.at(-1)![0]! - X) / (L.potL / 2));
          return { trees: L.trees.length, deps: L.roots.filter((q: { id: string | null }) => q.id).length, canopy: (low - top) / (soil - top), apex: T.tw.at(-1), foot: T.tw[0], cal: up(T.D), potL: L.potL, nebari };
        });
        const at = width + 'px';
        expect(r.trees, at).toBe(1);
        expect(r.deps, at).toBe(0);
        // the canopy, from the crown's top to the lowest cushion's underside, is 55 to 65 hundredths of the tree's height
        expect(r.canopy, at + ' canopy').toBeGreaterThanOrEqual(.55);
        expect(r.canopy, at + ' canopy').toBeLessThanOrEqual(.65);
        // the trunk tapers to a third of its foot or less, and one caliper up it is at least twelve hundredths of the pot
        expect(r.apex, at + ' apex').toBeLessThanOrEqual(r.foot / 3);
        expect(r.apex, at + ' apex').toBeLessThanOrEqual(r.cal / 3);
        expect(r.cal / r.potL, at + ' trunk').toBeGreaterThanOrEqual(.12);
        // three or four buttress roots though nothing roots under it, each reaching six tenths of the pot's half-length
        expect(r.nebari.length, at + ' nebari').toBeGreaterThanOrEqual(3);
        expect(r.nebari.length, at + ' nebari').toBeLessThanOrEqual(4);
        for (const n of r.nebari) expect(n, at + ' root reach').toBeGreaterThanOrEqual(.6);
        footOk(await page.evaluate(ground), 'small tree ' + at);
        await page.close();
      }
    } finally { await browser.close(); }
  }, 60000);

  it('names every hop of a lit leaf’s route, reached or not, at every width, and leads a burl with the hop the leaf exercises', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [file, name] of recorded) {
        const state = folded(file);
        for (const width of [1440, 768, 390]) {
          const page = await growPage(browser, server.url, state, width, width < 500);
          await page.waitForTimeout(2500);
          const seen = await page.evaluate(() => {
            const w = (0, eval)('({ gw, gbLight })'), B = w.gw.B, S = w.gw.state;
            const unit = (id: string) => S.units.find((u: { id: string }) => u.id === id);
            // a name cut short to fit still starts the way the file's name does
            const says = (text: string, label: string) => text.startsWith(label) || (text.includes('…') && label.startsWith(text.slice(0, text.indexOf('…'))));
            const svg = B.svg.getBoundingClientRect(), out: string[] = [];
            let leaves = 0;
            for (const id of Object.keys(B.leaf)) {
              const leaf = B.leaf[id] as SVGElement;
              if (leaf.classList.contains('gone') || !leaf.getBoundingClientRect().width) continue;
              const x = S.scenarios.find((q: { id: string }) => q.id === id), j = S.journeys.find((q: { id: string }) => q.id === x.journey);
              if (!j) continue;
              leaves++;
              w.gw.hov = 's:' + id; w.gbLight();
              for (const u of j.units as string[]) {
                const part = unit(u);
                if (part.root) { const t = B.root[u] && B.root[u].querySelector('.rlbl'); if (!t || !t.getBoundingClientRect().width) out.push(id + ': no name for ' + part.label); continue; }
                const k = Object.keys(B.klbl).find((q) => B.knot[q] && B.knot[q].__ids.includes(u)), t = k ? B.klbl[k] as SVGTextElement : null;
                const r = t && t.classList.contains('on') ? t.getBoundingClientRect() : null;
                if (!t || !r || !r.width) { out.push(id + ': no name for ' + part.label); continue; }
                if (r.left < svg.left - .5 || r.right > svg.right + .5 || r.top < svg.top - .5 || r.bottom > svg.bottom + .5) out.push(id + ': ' + part.label + ' cut off by the edge');
                if (!says(t.textContent ?? '', B.knot[k!].__ids.length > 1 && u !== x.unit ? (t.textContent ?? '') : part.label)) out.push(id + ': ' + part.label + ' named "' + t.textContent + '"');
              }
              // the names on the route never sit on one another, nor on a leaf
              const meet = (p: DOMRect, q: DOMRect, m: number) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > m && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > m;
              const on = Object.values(B.klbl).filter((t) => (t as SVGElement).classList.contains('on')) as SVGTextElement[], all = on.map((t) => t.getBoundingClientRect());
              for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) if (meet(all[a]!, all[b]!, .5)) out.push(id + ': two names overlap');
              const blades = Array.from(B.svg.querySelectorAll('.gb-lf:not(.gone) .blade') as NodeListOf<Element>).map((e) => e.getBoundingClientRect()).filter((r) => r.width);
              on.forEach((t, a) => { if (blades.some((r) => meet(all[a]!, r, 1.5))) out.push(id + ': ' + t.textContent + ' sits on a leaf'); });
            }
            w.gw.hov = null; w.gbLight();
            return { leaves, out };
          });
          expect(seen.leaves, name + ' ' + width).toBeGreaterThan(3);
          expect(seen.out, name + ' ' + width).toEqual([]);
          await page.close();
        }
      }
    } finally { await browser.close(); }
  }, 180000);

  it('sets each card by what it explains, never over a name or with a hairline across one or, past its first 12 px, across a twig, and has the card and the tree agree on what a leaf runs', async () => {
    const server = await startUi({ dir: temp(), port: 0, token: 'tk-0123456789abcdef' }); servers.push(server);
    const browser = await chromium.launch({ headless: true });
    try {
      for (const [file, name] of recorded) {
        const state = folded(file);
        for (const width of [1440, 1024, 768]) {
          const page = await growPage(browser, server.url, state, width);
          await page.waitForTimeout(2500);
          const ins = page.getByTestId('grow-inspector'), inspector = await ins.count() ? await ins.textContent() : null;
          // every leaf, root and knot in turn, and later the same with a leaf pinned; at 1440 a card also keeps off every cushion
          const cards = () => page.evaluate((wide: boolean) => {
            const w = (0, eval)('({ gw, gbHover })'), B = w.gw.B, L = B.L, out: string[] = [];
            const m = (B.svg as SVGSVGElement).getScreenCTM()!, px = (p: number[]) => [m.a * p[0]! + m.c * p[1]! + m.e, m.b * p[0]! + m.d * p[1]! + m.f];
            // does the segment a-b pass through the box r (Liang-Barsky)?
            const cross = (a: number[], b: number[], r: DOMRect) => {
              let t0 = 0, t1 = 1; const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!;
              for (const [p, q] of [[-dx, a[0]! - r.left], [dx, r.right - a[0]!], [-dy, a[1]! - r.top], [dy, r.bottom - a[1]!]] as const) {
                if (p === 0) { if (q < 0) return false; continue; }
                const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
              }
              return t1 - t0 > .02;
            };
            const things: Array<[string, Element]> = [];
            for (const id of Object.keys(B.leaf)) if (!B.leaf[id].classList.contains('gone') && B.leaf[id].getBoundingClientRect().width) things.push(['s:' + id, B.leaf[id]]);
            for (const id of Object.keys(B.root)) things.push(['u:' + id, B.root[id]]);
            for (const k of Object.keys(B.klbl)) if (B.knot[k]) things.push(['u:' + B.knot[k].__ids[0], B.knot[k]]);
            const meet = (c: DOMRect, r: DOMRect) => Math.min(c.right, r.right) - Math.max(c.left, r.left) > .5 && Math.min(c.bottom, r.bottom) - Math.max(c.top, r.top) > .5;
            let cards = 0;
            // a card covers no name, the faded ones included, no word of a journey's and no root's name, and no hairline crosses one
            const look = (k: string, c: DOMRect, kl: Element | null, lead: number[][]) => {
              const names = [...Object.values(B.klbl) as Element[]].filter((t) => t.classList.contains('on') || t.classList.contains('kdim')).concat(Array.from(B.svg.querySelectorAll('.rlbl, .lbl text') as NodeListOf<Element>)).map((t) => [t, t.getBoundingClientRect()] as const).filter(([, r]) => r.width);
              for (const [t, r] of names) {
                if (meet(c, r)) out.push(k + ': card covers ' + (t.classList.contains('kdim') ? 'the faded ' : '') + t.textContent);
                for (let i = 1; i < lead.length; i++) if (t !== kl && cross(lead[i - 1]!, lead[i]!, r)) out.push(k + ': hairline crosses ' + t.textContent);
              }
              // over the tree a card keeps 12 px off every knot's name but the thing's own (less a pixel, for rounding)
              if (!L.narrow) for (const [t, r] of names) {
                if (t === kl || !t.classList.contains('klbl')) continue;
                const d = Math.hypot(Math.max(r.left - c.right, 0, c.left - r.right), Math.max(r.top - c.bottom, 0, c.top - r.bottom));
                if (d < 11) out.push(k + ': card ' + d.toFixed(1) + ' px from ' + t.textContent);
              }
              // and past its first 12 px the hairline keeps 12 px off every word but the thing's own name (less a pixel, for
              // where the line is rounded)
              const own = k.startsWith('u:') && B.root[k.slice(2)] ? Array.from(B.root[k.slice(2)].querySelectorAll('.rlbl') as NodeListOf<Element>) : [];
              for (const [t, r] of names) {
                if (t === kl || own.includes(t)) continue;
                let near = Infinity;
                for (let i = 1; i < lead.length; i++) {
                  const a = lead[i - 1]!, b = lead[i]!, n = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);
                  for (let s = 0; s <= n; s += 1) {
                    const x = a[0]! + (b[0]! - a[0]!) * s / (n || 1), y = a[1]! + (b[1]! - a[1]!) * s / (n || 1);
                    if (Math.hypot(x - lead[0]![0]!, y - lead[0]![1]!) >= 12) near = Math.min(near, Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)));
                  }
                }
                if (near < 11) out.push(k + ': hairline ' + near.toFixed(1) + ' px from ' + t.textContent);
              }
              // and past its first 12 px the hairline crosses no twig: it reaches a leaf at its nearest edge, never across the twigs
              // of the pads it passes
              const twigs = Array.from(B.svg.querySelectorAll('path.tw') as NodeListOf<SVGGeometryElement>).filter((e) => !e.closest('.budg') && e.getBoundingClientRect().width);
              const inFill = (e: SVGGeometryElement, x: number, y: number) => { const q = e.getScreenCTM()!.inverse(); return e.isPointInFill(new DOMPoint(q.a * x + q.c * y + q.e, q.b * x + q.d * y + q.f)); };
              let twig = false;
              for (let i = 1; i < lead.length && !twig; i++) {
                const a = lead[i - 1]!, b = lead[i]!, n = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);
                for (let s = 0; s <= n && !twig; s += 1) {
                  const x = a[0]! + (b[0]! - a[0]!) * s / (n || 1), y = a[1]! + (b[1]! - a[1]!) * s / (n || 1);
                  if (Math.hypot(x - lead[0]![0]!, y - lead[0]![1]!) >= 12) twig = twigs.some((e) => inFill(e, x, y));
                }
              }
              if (twig) out.push(k + ': hairline crosses a twig');
              if (wide) for (const e of Array.from(B.svg.querySelectorAll('.pfill') as NodeListOf<Element>)) { const r = e.getBoundingClientRect(); if (r.width && meet(c, r)) out.push(k + ': card on a cushion of ' + (e.closest('[data-pad]') || e).getAttribute('data-pad')); }
            };
            for (const [k, el] of things) {
              w.gbHover(k, el);
              const tip = B.tip as HTMLElement;
              // (a pinned thing's card is the inspector beside the tree, where there is one)
              if (tip.hidden) { if (k !== w.gw.pinned || L.narrow) out.push(k + ': no card'); continue; }
              cards++;
              if (tip.classList.contains('dock') || !tip.parentElement!.contains(B.svg)) out.push(k + ': card not over the tree');
              const c = tip.getBoundingClientRect(), d = B.lead.getAttribute('d') || '';
              const lead = (d.match(/-?[\d.]+/g) || []).map(Number).reduce((a: number[][], v: number, i: number) => { if (i % 2) a[a.length - 1]!.push(v); else a.push([v]); return a; }, []).map(px);
              const kk = k.startsWith('u:') && B.knot[k.slice(2)] ? Object.keys(B.klbl).find((q) => B.knot[q] === B.knot[k.slice(2)]) : undefined, kl: Element | null = kk ? B.klbl[kk] : null;
              look(k, c, kl, lead);
              // a knot's card hangs off its name, which stands out, so only one line runs to the knot: the name's own
              if (kl && kl.classList.contains('on') && !kl.classList.contains('pt')) out.push(k + ': its name does not stand out');
              if (kl && kl.classList.contains('on') && lead.length) {
                const r = kl.getBoundingClientRect(), a = lead[0]!;
                if (a[0]! < r.left - 3 || a[0]! > r.right + 3 || a[1]! < r.top - 3 || a[1]! > r.bottom + 3) out.push(k + ': second line to the knot');
              }
              // a root's card sits by where the root crosses the rim
              const rr = k.startsWith('u:') && B.root[k.slice(2)] ? L.roots.find((q: { id: string }) => q.id === k.slice(2)) : null;
              if (rr) {
                const P0 = L.potC - L.potL / 2, P1 = L.potC + L.potL / 2, rim = px(rr.pts.find((p: number[]) => p[0]! < P0 || p[0]! > P1) || rr.pts[0]);
                const dx = Math.max(c.left - rim[0]!, 0, rim[0]! - c.right), dy = Math.max(c.top - rim[1]!, 0, rim[1]! - c.bottom);
                if (Math.hypot(dx, dy) > 90) out.push(k + ': card ' + Math.round(Math.hypot(dx, dy)) + 'px from its rim');
              }
            }
            w.gbHover(null);
            // on a phone the pinned thing's card stays under the drawing, and covers nothing in it either
            if (w.gw.pinned && !(B.tip as HTMLElement).hidden) look(w.gw.pinned + ' pinned', B.tip.getBoundingClientRect(), null, []);
            return { cards, out };
          }, width >= 1440);
          const seen = await cards();
          expect(seen.cards, name + ' ' + width).toBeGreaterThan(8);
          expect(seen.out, name + ' ' + width).toEqual([]);
          // the inspector, where there is one beside the tree, keeps what it said: a card floats over the tree
          if (inspector !== null) expect(await ins.textContent(), name + ' ' + width).toBe(inspector);
          // a leaf pinned as a click pins it, then every card again
          await page.evaluate(() => {
            const w = (0, eval)('({ gw, growPaint, gbTipOff })'), B = w.gw.B, id = Object.keys(B.leaf).find((q) => !B.leaf[q].classList.contains('gone') && B.leaf[q].getBoundingClientRect().width);
            w.gw.pinned = 's:' + id; if (!B.L.narrow) w.gbTipOff(B); w.growPaint();
          });
          await page.waitForTimeout(400);
          const pinned = await cards();
          expect(pinned.cards, name + ' ' + width + ' pinned').toBeGreaterThan(8);
          expect(pinned.out, name + ' ' + width + ' pinned').toEqual([]);
          await page.close();
        }
      }
      // A leaf that checks one hop of a journey says which. The hops after it are not its route: the card mutes them, and on
      // the tree they stay plain wood, named in muted ink, with no grey dots and no faded knots (those mean a break before them).
      const state = folded('tracegrove-max.jsonl');
      const page = await growPage(browser, server.url, state, 1440);
      await page.waitForTimeout(2500);
      const one = await page.evaluate(() => {
        const w = (0, eval)('({ gw, gbHover })'), B = w.gw.B, S = w.gw.state;
        const x = S.scenarios.find((q: { id: string; scenarioKind: string; journey: string | null; unit: string }) => B.leaf[q.id] && !B.leaf[q.id].classList.contains('gone') && q.scenarioKind !== 'happy' && q.journey && S.journeys.find((j: { id: string }) => j.id === q.journey).units.indexOf(q.unit) === 0);
        const j = S.journeys.find((q: { id: string }) => q.id === x.journey);
        w.gbHover('s:' + x.id, B.leaf[x.id]);
        const tip = B.tip as HTMLElement, label = (id: string) => S.units.find((u: { id: string }) => u.id === id).label;
        const faint = j.units.slice(1).filter((u: string) => !S.units.find((q: { id: string; root: boolean }) => q.id === u).root).map((u: string) => Object.keys(B.klbl).find((k) => B.knot[k] && B.knot[k].__ids.includes(u))).filter((k: string | undefined) => k && !B.knot[k].__ids.includes(x.unit));
        const out = {
          text: tip.textContent ?? '', want: 'Exercises ' + label(x.unit) + ' (hop 1 of ' + j.units.length + ')',
          ink: Array.from(tip.querySelectorAll('.path .gw-hop.hit')).map((e) => e.textContent!.replace(/\s*›\s*$/, '')), muted: tip.querySelectorAll('.path .gw-hop.un').length, n: j.units.length,
          first: label(x.unit), dots: (B.sapX.getAttribute('d') || '').length, faint: faint.length, unreached: faint.filter((k: string) => B.knot[k].classList.contains('unreached')).length,
          opacity: faint.length ? getComputedStyle(B.knot[faint[0]]).opacity : '',
          oos: faint.filter((k: string) => B.klbl[k].classList.contains('on') && B.klbl[k].classList.contains('oos') && getComputedStyle(B.klbl[k]).fill === getComputedStyle(tip.querySelector('.path .gw-hop.un .hl')!).color).length,
          named: faint.filter((k: string) => B.klbl[k].classList.contains('on')).length,
        };
        w.gbHover(null);
        return out;
      });
      expect(one.text).toContain(one.want);
      expect(one.ink).toEqual([one.first]);
      expect(one.muted).toBe(one.n - 1);
      expect(one.dots).toBe(0);
      expect(one.faint).toBeGreaterThan(0);
      expect(one.unreached).toBe(0);
      expect(Number(one.opacity)).toBeGreaterThan(.45);
      expect(one.named).toBeGreaterThan(0);
      expect(one.oos).toBe(one.named);
      // At rest a tree of many parts still carries a few names.
      const rest = await page.evaluate(() => document.querySelectorAll('[data-testid="grow"] .klbl.on').length);
      expect(rest).toBeGreaterThanOrEqual(3);
      // Never reached is drawn as small grey dots with no ring, the key's swatch the same; a cut is marked in neutral ink, never
      // in the red that means failed.
      await explain(page);
      const look = await page.evaluate(() => {
        const w = (0, eval)('({ gw })'), B = w.gw.B, rgb = (c: string) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        const dots = getComputedStyle(B.sapX), key = document.querySelector('[data-testid="grow"] .gw-legend path.rdots');
        return { dash: dots.strokeDasharray, cap: dots.strokeLinecap, key: key ? getComputedStyle(key).strokeDasharray : null, cut: Array.from(B.svg.querySelectorAll('.cutmk, .cuttag, .gb-lf .nick') as NodeListOf<Element>).map((e) => rgb(getComputedStyle(e).stroke !== 'none' ? getComputedStyle(e).stroke : getComputedStyle(e).fill)) };
      });
      expect(look.dash.replace(/px/g, '').split(/[ ,]+/).map(Number)[0]).toBe(0);
      expect(look.cap).toBe('round');
      expect(look.key).not.toBeNull();
      expect(look.key!.replace(/px/g, '').split(/[ ,]+/).map(Number)[0]).toBe(0);
      expect(look.cut.length).toBeGreaterThan(0);
      for (const [r, g, b] of look.cut) expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!), 'cut ink ' + [r, g, b]).toBeLessThan(30);
      await page.close();
    } finally { await browser.close(); }
  }, 240000);
});
