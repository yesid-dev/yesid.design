import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, type Page } from '@playwright/test';

// Long enough for Chromium to paint while the parser waits for the rest of the document.
export const PAUSE_MS = 1_500;

/**
 * Start every CSS animation paused, at its first moment. `ParsedEnd` stops holding a component back
 * after 3s; a slow machine must not reach that limit, so a test moves the animation by hand.
 */
function withStillAnimations(html: string): string {
	return html.replace('</head>', '<style>* { animation-play-state: paused !important; }</style></head>');
}

/**
 * Serve the Gallery from another port, sending `documentPath` in two writes with a pause at the
 * offset `splitAt` returns, as a slow network or a busy server would. With `cut`, the rest never
 * arrives: the connection drops there.
 */
export async function streamingProxy(
	origin: string,
	documentPath: string,
	splitAt: (html: string) => number,
	{ cut = false } = {},
) {
	const server = createServer(async (request, response) => {
		// Only the path and query come from the request; the upstream origin stays fixed, so a
		// request target such as //other.host/ or an absolute URL cannot redirect the fetch.
		const requested = new URL(request.url ?? '/', 'http://proxy.invalid');
		const target = new URL(origin);
		target.pathname = requested.pathname;
		target.search = requested.search;
		const upstream = await fetch(target);
		const type = upstream.headers.get('content-type') ?? 'application/octet-stream';
		if (target.pathname !== documentPath) {
			response.writeHead(upstream.status, { 'content-type': type });
			response.end(Buffer.from(await upstream.arrayBuffer()));
			return;
		}
		const html = withStillAnimations(await upstream.text());
		const split = splitAt(html);
		if (split <= 0 || split >= html.length) throw new Error(`${documentPath} has no split point`);
		response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
		response.write(html.slice(0, split));
		await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
		if (cut) response.destroy();
		else response.end(html.slice(split));
	});
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	const { port } = server.address() as AddressInfo;
	return {
		url: `http://127.0.0.1:${port}${documentPath}`,
		close: () => new Promise<void>((resolve) => server.close(() => resolve())),
	};
}

export type Box = { x: number; y: number; width: number; height: number };
type Frame = Box & { time: number; visible: boolean };
type Shift = { time: number; previous: Box; current: Box };

/** Record `selector`'s box in every rendered frame until load, and each layout shift of a node inside it. */
export async function watchBox(page: Page, selector: string): Promise<void> {
	await page.addInitScript((watched) => {
		const record = { frames: [] as Frame[], shifts: [] as Shift[] };
		Object.assign(window, { __watched: record });
		const box = ({ x, y, width, height }: DOMRectReadOnly) => ({ x, y, width, height });
		const inside = (node: Node | null) =>
			!!(node instanceof Element ? node : node?.parentElement)?.closest(watched);
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries() as (PerformanceEntry & { sources: { node: Node | null; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[] })[]) {
				for (const source of entry.sources) {
					if (!inside(source.node)) continue;
					record.shifts.push({ time: entry.startTime, previous: box(source.previousRect), current: box(source.currentRect) });
				}
			}
		}).observe({ type: 'layout-shift', buffered: true });
		const frame = () => {
			const element = document.querySelector(watched);
			if (element) {
				record.frames.push({
					time: performance.now(),
					...box(element.getBoundingClientRect()),
					visible: getComputedStyle(element).visibility === 'visible',
				});
			}
			if (document.readyState !== 'complete') requestAnimationFrame(frame);
		};
		requestAnimationFrame(frame);
	}, selector);
}

/** Wait for the Gallery to hydrate and fonts to settle, then return the record and the settled box. */
export async function settle(page: Page, selector: string) {
	await expect(page.locator('html')).toHaveAttribute('data-gallery-ready', 'true');
	return page.evaluate(async (watched) => {
		await document.fonts.ready;
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
		const { x, y, width, height } = document.querySelector(watched)!.getBoundingClientRect();
		const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
		const paint = performance.getEntriesByName('first-contentful-paint')[0];
		const record = (window as unknown as { __watched?: { frames: Frame[]; shifts: Shift[] } }).__watched;
		return {
			frames: record?.frames ?? [],
			shifts: record?.shifts ?? [],
			settled: { x, y, width, height },
			viewport: innerHeight,
			parsed: navigation!.domInteractive,
			firstPaint: paint?.startTime,
		};
	}, selector);
}

type Settled = Awaited<ReturnType<typeof settle>>;

/** Fail unless Chromium painted mid-stream and every visible frame showed the settled box. */
export function expectSteadyWhileStreaming(result: Settled, name: string): void {
	const partial = result.frames.filter((frame) => frame.time < result.parsed - PAUSE_MS / 2);
	expect(partial.length, `Chromium rendered frames while the ${name} was partly parsed`).toBeGreaterThan(0);
	expect(result.shifts, `no layout shift names a ${name} node`).toEqual([]);
	const near = (a: number, b: number) => Math.abs(a - b) <= 1;
	const moved = result.frames.filter((frame) => frame.visible && !(near(frame.x, result.settled.x)
		&& near(frame.y, result.settled.y) && near(frame.width, result.settled.width) && near(frame.height, result.settled.height)));
	expect(moved, `a visible ${name} always has its settled box ${JSON.stringify(result.settled)}`).toEqual([]);
}

/** The offsets where `html` has an element, an svg or text of its own between `from` and `to`. */
function partsBetween(html: string, from: number, to: number): number[] {
	const parts = /<!--[\s\S]*?-->|<svg\b[\s\S]*?<\/svg>|<[^>]*>|[^<]+/g;
	return [...html.slice(from, to).matchAll(parts)]
		.filter(([part]) => part.trim() && !/^<[!/]/.test(part))
		.map(({ index }) => from + index);
}

/**
 * Load `path` with the parser stopped before every part of the element that has `start` in its tag, up
 * to its `ParsedEnd`. `check` runs at each stop, once the page is painted as it stands there. Resolves
 * with the number of stops.
 */
export async function stopParserInside(
	page: Page,
	{ path, start }: { path: string; start: string },
	check: (stop: number) => Promise<void>,
): Promise<number> {
	const gates: { opened: Promise<void>; open: () => void }[] = [];
	const source = (stop: number) => `/__parser-stop/${stop}`;
	await page.route('**/__parser-stop/*', async (route) => {
		await gates[Number(route.request().url().split('/').pop())]!.opened;
		await route.fulfill({ contentType: 'text/javascript', body: 'document.currentScript.remove();' });
	});
	await page.route((url) => url.pathname === path, async (route) => {
		const response = await route.fetch();
		const html = withStillAnimations(await response.text());
		const from = html.indexOf('>', html.indexOf(start)) + 1;
		const to = html.lastIndexOf('<', html.indexOf('data-parsed-end', from));
		if (from <= 0 || to < from) throw new Error(`${path} has no ${start} that ends with ParsedEnd`);
		let body = html.slice(0, from);
		let done = from;
		for (const offset of partsBetween(html, from, to)) {
			body += `${html.slice(done, offset)}<script src="${source(gates.length)}"></script>`;
			done = offset;
			let open!: () => void;
			gates.push({ opened: new Promise<void>((resolve) => (open = resolve)), open });
		}
		await route.fulfill({ response, body: body + html.slice(done) });
	});
	try {
		await page.goto(path, { waitUntil: 'commit' });
		for (let stop = 0; stop === 0 || stop < gates.length; stop++) {
			await expect(page.locator(`script[src="${source(stop)}"]`)).toBeAttached();
			await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
			await check(stop);
			gates[stop]!.open();
		}
	} finally {
		for (const { open } of gates) open();
	}
	return gates.length;
}
