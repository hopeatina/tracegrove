import { parse, type DefaultTreeAdapterTypes } from 'parse5';
import type { Page, Response } from 'playwright';

/** The first HTML title in tree order, excluding foreign content such as SVG titles. */
export function htmlTitle(doc: DefaultTreeAdapterTypes.Node): string {
  function find(node: DefaultTreeAdapterTypes.Node): string | undefined {
    if ('tagName' in node && node.tagName === 'title' && node.namespaceURI === 'http://www.w3.org/1999/xhtml')
      return node.childNodes.map(child => 'value' in child ? child.value : '').join('').replace(/[\t\n\f\r ]+/g, ' ').replace(/^ | $/g, '');
    if ('childNodes' in node) {
      for (const child of node.childNodes) {
        const title = find(child);
        if (title !== undefined) return title;
      }
    }
    return undefined;
  }
  return find(doc) ?? '';
}

export type TitleRead = 'title' | 'responseTitle';

/** Only immutable response bytes can establish the title of the delivered static page. */
export class DocumentTitleReader {
  private response: Response | null = null;
  private responseTitle: string | undefined;

  navigate(response: Response | null): void {
    this.response = response;
    this.responseTitle = undefined;
  }

  async read(page: Page, name: TitleRead): Promise<string> {
    if (name === 'title') return page.title();
    if (this.responseTitle !== undefined) return this.responseTitle;
    const response = this.response;
    if (!response) throw new Error('responseTitle requires a browser navigation with an HTTP response');
    const headers = response.headers();
    const length = headers['content-length'];
    // A static host supplies the exact uncompressed length. Reject unknown or compressed
    // sizes before asking Playwright to buffer a body from a user-selected origin.
    if (!/^text\/html\b/i.test(headers['content-type'] ?? '') || !length || !/^\d+$/.test(length)
      || Number(length) > 8 * 1024 * 1024 || (headers['content-encoding'] && headers['content-encoding'] !== 'identity'))
      throw new Error('responseTitle requires a bounded, uncompressed HTML response');
    this.responseTitle = htmlTitle(parse(await response.text()));
    return this.responseTitle;
  }
}
