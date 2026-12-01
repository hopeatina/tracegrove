import type { Browser, BrowserContext, Page, Request } from 'playwright';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Deadline } from '../../core/deadline.ts';
import { readBoundedFile } from '../../core/boundedFile.ts';
import { DocumentTitleReader } from './documentTitle.ts';
import { browserLocator } from './locator.ts';
import { BrowserCommand, BrowserObservation, BrowserNetworkObservation } from '../../protocol/schemas/browser.ts';
import { BrowserRequestPolicy } from './requestPolicy.ts';
import type { RequestBudget } from '../../core/requestBudget.ts';

export class BrowserStepError extends Error {
  constructor(readonly code: string, readonly phase?: 'capture' | 'frame' | 'flush') { super(phase ? `${code}:${phase}` : code); this.name = 'BrowserStepError'; }
}

/** Local browser facts only. Qualification and artifact admission belong to the controller. */
export class BrowserDriver {
  private closing: Promise<void> | undefined;
  private busy = false;
  private readonly titles = new DocumentTitleReader();
  private latestFrameAt = 0;
  private onFrame: ((timestamp: number) => void) | undefined;
  private constructor(
    private readonly origin: string,
    private readonly browser: Browser,
    private readonly context: BrowserContext,
    private readonly page: Page,
    private readonly mediaDir: string,
    private readonly inputMode: 'pointer' | 'keyboard' | 'touch',
    private readonly requestBudget?: RequestBudget,
  ) {}

  static async start(input: { origin: string; deadline: Deadline; signal?: AbortSignal;
    allowedMethods?: readonly string[]; allowedResourcePrefixes?: readonly string[];
    bearer?: string; viewport?: { width: number; height: number }; locale?: string; timezoneId?: string; reducedMotion?: boolean;
    /** Third-party origins page subresources may load from; never sent the bearer. */
    extraOrigins?: readonly string[];
    /** A same-origin sign-in path opened before recording starts; a secret, never recorded. */
    entryPath?: string;
    inputMode?: 'pointer' | 'keyboard' | 'touch';
    onNetwork?: (observation: BrowserNetworkObservation) => void;
    requestBudget?: RequestBudget;
  }): Promise<BrowserDriver> {
    let origin: URL;
    try { origin = new URL(input.origin); } catch { throw new BrowserStepError('invalid_origin'); }
    if (!['http:', 'https:'].includes(origin.protocol) || origin.href !== `${origin.origin}/` || origin.username || origin.password) {
      throw new BrowserStepError('invalid_origin');
    }
    const extraOrigins = new Set((input.extraOrigins ?? []).map(value => {
      let extra: URL;
      try { extra = new URL(value); } catch { throw new BrowserStepError('invalid_origin'); }
      if (extra.protocol !== 'https:' || extra.href !== `${extra.origin}/` || extra.username || extra.password) throw new BrowserStepError('invalid_origin');
      return extra.origin;
    }));
    let entry: URL | null = null;
    if (input.entryPath) {
      try { entry = new URL(input.entryPath, origin.origin); } catch { throw new BrowserStepError('origin_not_admitted'); }
      if (entry.origin !== origin.origin || !input.entryPath.startsWith('/') || input.entryPath.startsWith('//')) throw new BrowserStepError('origin_not_admitted');
    }
    const signal = input.deadline.signal(input.signal);
    if (signal.aborted) throw new BrowserStepError(input.signal?.aborted ? 'browser_cancelled' : 'browser_timeout');
    const mediaDir = await mkdtemp(join(tmpdir(), 'tracegrove-browser-'));
    let browser: Browser | undefined;
    const abort = () => { void browser?.close().catch(() => {}); };
    signal.addEventListener('abort', abort, { once: true });
    // Which setup stage failed decides the typed code, so a missing engine and a missing encoder read differently.
    let stage: 'launch' | 'page' | 'video' = 'launch';
    try {
      // Loaded on first browser step so HTTP-only runs never pay Playwright's import cost.
      const { chromium } = await import('playwright');
      browser = await chromium.launch({ headless: true, timeout: Math.max(1, input.deadline.remainingMs()) });
      stage = 'page';
      signal.throwIfAborted();
      const context = await browser.newContext({
        serviceWorkers: 'block', acceptDownloads: false,
        viewport: input.viewport ?? { width: 1280, height: 720 },
        hasTouch: input.inputMode === 'touch',
        ...(input.locale ? { locale: input.locale } : {}),
        ...(input.timezoneId ? { timezoneId: input.timezoneId } : {}),
        reducedMotion: input.reducedMotion ? 'reduce' : 'no-preference',
      });
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      context.on('page', extra => { if (extra !== page) void extra.close().catch(() => {}); });
      page.on('dialog', dialog => { void dialog.dismiss().catch(() => {}); });
      const requests = new WeakMap<Request, number>();
      const privateRequests = new WeakSet<Request>();
      let nextRequest = 0;
      let suppressNetwork = false;
      const observeNetwork = (kind: BrowserNetworkObservation['kind'], request: Request, status: number | null) => {
        if (suppressNetwork) { privateRequests.add(request); return; }
        if (!input.onNetwork || privateRequests.has(request)) return;
        try {
          let requestId = requests.get(request);
          if (requestId === undefined) { requestId = ++nextRequest; requests.set(request, requestId); }
          const url = new URL(request.url());
          input.onNetwork(BrowserNetworkObservation.parse({ kind, requestId, method: request.method(), url: `${url.origin}${url.pathname}`.slice(0, 4096), status }));
        } catch { void context.close().catch(() => {}); }
      };
      page.on('request', request => observeNetwork('request', request, null));
      page.on('response', response => observeNetwork('response', response.request(), response.status()));
      page.on('requestfailed', request => observeNetwork('failed', request, null));
      // CDP pauses every redirect hop. Continue the native response stream rather
      // than buffering/proxying it through route.fetch (which breaks chat/SSE).
      const network = await context.newCDPSession(page);
      const frameTree = await network.send('Page.getFrameTree');
      if (!frameTree.frameTree.frame.id) throw new BrowserStepError('browser_setup_failed');
      const policy = new BrowserRequestPolicy({ origin: origin.origin, mainFrameId: frameTree.frameTree.frame.id,
        extraOrigins, ...(input.allowedMethods ? { allowedMethods: input.allowedMethods } : {}),
        ...(input.allowedResourcePrefixes ? { allowedResourcePrefixes: input.allowedResourcePrefixes } : {}),
        ...(input.requestBudget ? { requestBudget: input.requestBudget } : {}), entry });
      network.on('Fetch.requestPaused', event => {
        let url: URL;
        try { url = new URL(event.request.url); } catch {
          void network.send('Fetch.failRequest', { requestId: event.requestId, errorReason: 'BlockedByClient' }).catch(() => context.close().catch(() => {}));
          return;
        }
        const own = url.origin === origin.origin;
        let allowed: boolean;
        try { allowed = policy.allows(event); }
        catch {
          void network.send('Fetch.failRequest', { requestId: event.requestId, errorReason: 'BlockedByClient' }).catch(() => {});
          void context.close().catch(() => {});
          return;
        }
        const operation = allowed
          ? network.send('Fetch.continueRequest', { requestId: event.requestId,
            ...(own && input.bearer ? { headers: [...Object.entries(event.request.headers).filter(([name]) => name.toLowerCase() !== 'authorization').map(([name, value]) => ({ name, value: String(value) })), { name: 'Authorization', value: `Bearer ${input.bearer}` }] } : {}),
          })
          : network.send('Fetch.failRequest', { requestId: event.requestId, errorReason: 'BlockedByClient' });
        void operation.catch(() => context.close().catch(() => {}));
      });
      await network.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
      if (entry) {
        // Before recording: the link is a credential, so it must not appear in the video or the network log.
        stage = 'page';
        suppressNetwork = true;
        const bootstrapDeadline = input.deadline.child(15_000);
        await page.goto(entry.href, { timeout: Math.max(1, bootstrapDeadline.remainingMs()), waitUntil: 'load' });
        await page.waitForLoadState('networkidle', { timeout: Math.max(1, bootstrapDeadline.remainingMs()) }).catch(() => undefined);
        if (new URL(page.url()).origin !== origin.origin) throw new BrowserStepError('origin_not_admitted');
        if (bootstrapDeadline.expired()) throw new BrowserStepError('browser_timeout');
        await page.goto('about:blank', { timeout: Math.max(1, bootstrapDeadline.remainingMs()), waitUntil: 'load' });
        if (bootstrapDeadline.expired()) throw new BrowserStepError('browser_timeout');
        if (page.url() !== 'about:blank') throw new BrowserStepError('browser_setup_failed');
        policy.finishBootstrap();
        suppressNetwork = false;
      }
      signal.throwIfAborted();
      const driver = new BrowserDriver(origin.origin, browser, context, page, mediaDir, input.inputMode ?? 'pointer', input.requestBudget);
      // Keep mobile pixels at their native size; VP9's chroma grid needs even dimensions.
      const viewport = input.viewport ?? { width: 1280, height: 720 };
      const videoSize = { width: Math.ceil(viewport.width / 2) * 2, height: Math.ceil(viewport.height / 2) * 2 };
      stage = 'video';
      await page.screencast.start({ path: join(mediaDir, 'recording.webm'), size: videoSize,
        onFrame: frame => { driver.latestFrameAt = frame.timestamp; driver.onFrame?.(frame.timestamp); },
      });
      signal.throwIfAborted();
      return driver;
    } catch (error) {
      await browser?.close().catch(() => {});
      await rm(mediaDir, { recursive: true, force: true }).catch(() => {});
      input.requestBudget?.throwIfBlocked();
      if (input.signal?.aborted) throw new BrowserStepError('browser_cancelled');
      if (signal.aborted) throw new BrowserStepError('browser_timeout');
      if (error instanceof BrowserStepError) throw error;
      if (stage === 'page') throw new BrowserStepError('browser_setup_failed');
      throw new BrowserStepError(stage === 'launch' ? 'browser_unavailable' : 'video_encoder_missing');
    } finally { signal.removeEventListener('abort', abort); }
  }

  async execute(input: unknown, deadline: Deadline, parent?: AbortSignal): Promise<BrowserObservation> {
    this.requestBudget?.throwIfBlocked();
    const command = BrowserCommand.parse(input);
    if (this.closing) throw new BrowserStepError('browser_closed');
    if (this.busy) throw new BrowserStepError('browser_busy');
    const signal = deadline.signal(parent);
    signal.throwIfAborted();
    this.busy = true;
    // A read timeout has no late mutation to revoke. Keep its recording alive;
    // user cancellation and mutating operations still close the context.
    const abort = () => {
      if (command.kind !== 'read' || parent?.aborted) void this.close().catch(() => {});
    };
    signal.addEventListener('abort', abort, { once: true });
    try {
      signal.throwIfAborted();
      const timeout = Math.max(1, deadline.remainingMs());
      let status: number | null = null;
      let text: string | null = null;
      let textTruncated = false;
      if (command.kind === 'navigate') {
        const url = new URL(command.path, this.origin);
        if (url.origin !== this.origin || url.username || url.password) throw new BrowserStepError('origin_not_admitted');
        const response = await this.page.goto(url.href, { timeout, waitUntil: 'domcontentloaded' });
        this.titles.navigate(response);
        status = response?.status() ?? null;
      } else if (command.kind === 'read' && command.target.by === 'document') {
        const value = await this.titles.read(this.page, command.target.name);
        text = value.slice(0, 8192); textTruncated = value.length > 8192;
      } else {
        if (command.target.by === 'document') throw new BrowserStepError('browser_operation_failed');
        const locator = browserLocator(this.page, command.target);
        if (command.kind === 'click') {
          if (this.inputMode === 'touch') await locator.tap({ timeout });
          else if (this.inputMode === 'keyboard') {
            await locator.focus({ timeout });
            const key = await locator.evaluate(element => {
              if (element.matches('input[type=checkbox],input[type=radio],[role=checkbox],[role=radio],[role=switch]')) return 'Space';
              if (element.matches('button,a,summary,input[type=button],input[type=submit],input[type=reset],[role=button],[role=link]')) return 'Enter';
              return null; // A keyboard click on a text input means focus, not form submission.
            });
            if (key) await locator.press(key, { timeout });
          }
          else await locator.click({ timeout });
        }
        if (command.kind === 'fill') {
          if (this.inputMode === 'keyboard') { await locator.fill('', { timeout }); await locator.pressSequentially(command.value, { timeout }); }
          else await locator.fill(command.value, { timeout });
        }
        if (command.kind === 'read') {
          await locator.waitFor({ state: 'visible', timeout });
          // Bound the text before transporting it out of the page.
          const result = await locator.evaluate((element, property) => {
            if (property === 'value' && !(element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement)) throw new Error('expected a form control');
            if (property === 'value' && element instanceof HTMLInputElement && (element.type === 'password' || /password|one-time-code|^cc-/.test(element.autocomplete))) throw new Error('sensitive form control');
            const value = property === 'value' ? (element as HTMLInputElement).value : element.textContent ?? '';
            return { text: value.slice(0, 8192), truncated: value.length > 8192 };
          }, command.target.property, { timeout: Math.max(1, deadline.remainingMs()) });
          text = result.text; textTruncated = result.truncated;
        }
      }
      signal.throwIfAborted();
      if (new URL(this.page.url()).origin !== this.origin) throw new BrowserStepError('origin_not_admitted');
      this.requestBudget?.throwIfBlocked();
      return BrowserObservation.parse({ kind: command.kind, url: this.page.url().slice(0, 4096), status, text, textTruncated });
    } catch (error) {
      const cancelled = parent?.aborted === true;
      const timedOut = deadline.expired() || (error instanceof Error && error.name === 'TimeoutError');
      // Revoke failed mutating actions; a bounded read timeout can retain its video.
      if (cancelled || !timedOut || command.kind !== 'read') await this.close();
      this.requestBudget?.throwIfBlocked();
      if (cancelled) throw new BrowserStepError('browser_cancelled');
      if (timedOut) throw new BrowserStepError('browser_timeout');
      if (error instanceof BrowserStepError) throw error;
      // Playwright diagnostics may include filled values or page text. Never emit them as errors.
      throw new BrowserStepError('browser_operation_failed');
    } finally {
      this.busy = false;
      signal.removeEventListener('abort', abort);
    }
  }

  /** RPC closure acknowledgement, not a process-tree cleanup attestation. */
  close(): Promise<void> {
    this.closing ??= this.context.close().finally(() => this.browser.close());
    return this.closing;
  }

  /** Wait for a presented recording frame, then flush the encoder before closure. */
  async collectVideo(maxBytes = 32 * 1024 * 1024, deadline = Deadline.in(5000)): Promise<Buffer> {
    if (!this.closing) {
      const signal = deadline.signal();
      let phase: 'capture' | 'frame' | 'flush' = 'capture';
      try {
        signal.throwIfAborted();
        // Complete a layout-aware capture before defining the freshness barrier;
        // a newly delivered frame can still contain pixels queued before this capture.
        await this.page.screenshot({ type: 'png', animations: 'allow', caret: 'initial', timeout: Math.max(1, deadline.remainingMs()) });
        signal.throwIfAborted();
        // A DOM read or screenshot acknowledgement can precede recording delivery.
        // Browser presentation timestamps exclude frames already in flight.
        const since = Date.now() + 1;
        await new Promise<void>((resolve, reject) => {
          let captured = false;
          let presented = false;
          const finish = (error?: unknown) => {
            this.onFrame = undefined;
            signal.removeEventListener('abort', abort);
            if (error) reject(error); else resolve();
          };
          const abort = () => finish(signal.reason);
          this.onFrame = timestamp => {
            presented ||= timestamp >= since;
            if (captured && presented) finish();
          };
          signal.addEventListener('abort', abort, { once: true });
          void this.page.screenshot({ type: 'png', animations: 'allow', caret: 'initial', timeout: Math.max(1, deadline.remainingMs()) })
            .then(() => {
              captured = true;
              phase = 'frame';
              presented ||= this.latestFrameAt >= since;
              if (presented) finish();
            }, finish);
        });
        signal.throwIfAborted();
        phase = 'flush';
        const abort = () => { void this.close().catch(() => {}); };
        signal.addEventListener('abort', abort, { once: true });
        try { await this.page.screencast.stop(); signal.throwIfAborted(); }
        finally { signal.removeEventListener('abort', abort); }
      } catch {
        await this.close();
        throw new BrowserStepError('video_final_frame_unavailable', phase);
      }
    }
    await this.close();
    const bytes = readBoundedFile(join(this.mediaDir, 'recording.webm'), maxBytes);
    if (!bytes.length) throw new BrowserStepError('video_empty');
    return bytes;
  }

  async dispose(): Promise<void> {
    await this.close();
    await rm(this.mediaDir, { recursive: true, force: true });
  }
}
