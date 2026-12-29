import { expect, it, vi } from 'vitest';
import { parse } from 'parse5';
import type { Page, Response } from 'playwright';
import { DocumentTitleReader, htmlTitle } from '../src/adapters/browser/documentTitle.ts';

it.each([
  ['<title>Example page</title>', 'Example page'],
  ['<html><head><title>  A\t title\nwith   spaces  </title></head></html>', 'A title with spaces'],
  ['<title>First</title><title>Second</title>', 'First'],
  ['<svg><title>SVG title</title></svg><title>HTML title</title>', 'HTML title'],
  ['<svg><title>SVG title</title></svg>', ''],
  ['<p>No title here</p>', ''],
])('extracts the first HTML title from %s', (markup, expected) => {
  expect(htmlTitle(parse(markup))).toBe(expected);
});

function response(headers: Record<string, string>, body = '<title>Response title</title>'): Response {
  return {
    headers: () => headers,
    text: vi.fn(async () => body),
  } as unknown as Response;
}

function page(title = 'Live DOM title'): Page {
  return { title: vi.fn(async () => title) } as unknown as Page;
}

it('reads the live page title and returns the cached response title for responseTitle', async () => {
  const reader = new DocumentTitleReader();
  const navResponse = response({ 'content-type': 'text/html; charset=utf-8', 'content-length': '37' });
  reader.navigate(navResponse);
  const currentPage = page();

  await expect(reader.read(currentPage, 'title')).resolves.toBe('Live DOM title');
  await expect(reader.read(currentPage, 'responseTitle')).resolves.toBe('Response title');
  await expect(reader.read(currentPage, 'responseTitle')).resolves.toBe('Response title');
  expect(currentPage.title).toHaveBeenCalledTimes(1);
  expect(navResponse.text).toHaveBeenCalledTimes(1);
});

it('clears a previously read response title when navigation changes', async () => {
  const reader = new DocumentTitleReader();
  const firstResponse = response({ 'content-type': 'text/html', 'content-length': '37' });
  const secondResponse = response({ 'content-type': 'text/html', 'content-length': '37' }, '<title>Second page</title>');

  reader.navigate(firstResponse);
  await expect(reader.read(page(), 'responseTitle')).resolves.toBe('Response title');
  reader.navigate(secondResponse);
  await expect(reader.read(page(), 'responseTitle')).resolves.toBe('Second page');
  expect(firstResponse.text).toHaveBeenCalledTimes(1);
  expect(secondResponse.text).toHaveBeenCalledTimes(1);
});

it('requires a navigation response for responseTitle', async () => {
  const reader = new DocumentTitleReader();

  await expect(reader.read(page(), 'responseTitle')).rejects.toThrow(
    'responseTitle requires a browser navigation with an HTTP response',
  );
  reader.navigate(null);
  await expect(reader.read(page(), 'responseTitle')).rejects.toThrow(
    'responseTitle requires a browser navigation with an HTTP response',
  );
});

it.each([
  ['wrong MIME type', { 'content-type': 'application/json', 'content-length': '10' }],
  ['missing MIME type', { 'content-length': '10' }],
  ['missing content length', { 'content-type': 'text/html' }],
  ['non-numeric content length', { 'content-type': 'text/html', 'content-length': 'unknown' }],
  ['oversized response', { 'content-type': 'text/html', 'content-length': String(8 * 1024 * 1024 + 1) }],
  ['compressed response', { 'content-type': 'text/html', 'content-length': '10', 'content-encoding': 'gzip' }],
  ['non-identity content encoding', { 'content-type': 'text/html', 'content-length': '10', 'content-encoding': 'br' }],
])('rejects a response with %s before reading its body', async (_reason, headers) => {
  const reader = new DocumentTitleReader();
  const navResponse = response(headers);
  reader.navigate(navResponse);

  await expect(reader.read(page(), 'responseTitle')).rejects.toThrow(
    'responseTitle requires a bounded, uncompressed HTML response',
  );
  expect(navResponse.text).not.toHaveBeenCalled();
});
