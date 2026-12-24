import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, within } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	ChartDetails,
	ChartTooltip,
	SEVERITY_LEVELS,
	SeverityHourGrid,
	severityStep,
	type ChartDetailReading,
	type ChartDetailRow,
	type HourGridCell,
} from './index.js';

const chartContent = createRawSnippet(() => ({
	render: () =>
		'<div><button type="button" data-chart-datum="0">First</button><span data-chart-datum="1">Second</span></div>',
}));

const sampleReadings: readonly ChartDetailReading[] = [
	{
		key: 'slot-0',
		heading: '08:00',
		meta: '24 samples',
		rows: [
			{ label: 'Median', value: '1.2', colorVar: 'var(--chart-severity-0)' },
			{ label: 'Upper', value: '3.4', colorVar: 'var(--chart-severity-2)' },
		],
	},
	{
		key: 'slot-1',
		heading: '09:00',
		rows: [{ label: 'Median', value: '4.8', colorVar: 'var(--chart-severity-4)' }],
		action: { href: '#detail-1', label: 'Inspect slot' },
	},
];

const gridColumns = [
	{ id: 'c1', label: 'Mon' },
	{ id: 'c2', label: 'Tue' },
];

const gridRows = [
	{
		id: 'r1',
		label: '08:00',
		cells: [
			{ text: '12', level: 0, name: '08:00 Mon, 12' },
			{ text: '84', level: 4, name: '08:00 Tue, 84' },
		] satisfies readonly HourGridCell[],
	},
];

const gridScale = { label: 'Intensity', steps: ['Low', '', '', '', 'High'] };
const gridStates = { few: 'Sparse', none: 'None', unmeasured: 'No reading' };

function mockRect(
	element: Element,
	rect: { left: number; top: number; width: number; height: number },
): void {
	const full = {
		...rect,
		x: rect.left,
		y: rect.top,
		right: rect.left + rect.width,
		bottom: rect.top + rect.height,
		toJSON: () => ({}),
	};
	vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(full as DOMRect);
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('ChartTooltip', () => {
	it('renders heading, rows, swatches, and aria-hidden state via Portal', () => {
		const view = render(ChartTooltip, {
			props: {
				id: 'tip-1',
				open: true,
				xPct: 50,
				yPct: 50,
				heading: 'Period A',
				rows: [
					{ label: 'Series 1', value: '42%', colorVar: 'var(--chart-severity-1)' },
					{ label: '', value: 'Supplemental note' },
				],
				children: createRawSnippet(() => ({ render: () => '<div>Canvas</div>' })),
			},
		});

		const tooltip = document.getElementById('tip-1');
		expect(tooltip).toBeInTheDocument();
		expect(tooltip?.getAttribute('role')).toBe('tooltip');
		expect(tooltip?.getAttribute('aria-hidden')).toBe('false');
		expect(tooltip?.textContent).toContain('Period A');
		expect(tooltip?.textContent).toContain('Series 1');
		expect(tooltip?.textContent).toContain('42%');
		expect(tooltip?.textContent).toContain('Supplemental note');
		expect(tooltip?.querySelector('.chart-tooltip__swatch')).toBeInTheDocument();
		expect(view.getByText('Canvas')).toBeInTheDocument();
	});

	it('flips from top to bottom near the top viewport edge and clamps horizontally', async () => {
		Object.defineProperty(window, 'innerWidth', { configurable: true, value: 320 });
		Object.defineProperty(window, 'innerHeight', { configurable: true, value: 480 });
		const origRect = HTMLElement.prototype.getBoundingClientRect;
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
			if (this.dataset.slot === 'chart-tooltip-wrap') {
				return { left: 10, top: 10, right: 310, bottom: 210, width: 300, height: 200, x: 10, y: 10, toJSON: () => ({}) } as DOMRect;
			}
			if (this.dataset.slot === 'chart-tooltip') {
				return { left: 0, top: 0, right: 160, bottom: 60, width: 160, height: 60, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
			}
			return origRect.call(this);
		});

		const view = render(ChartTooltip, {
			props: {
				id: 'tip-flip',
				open: false,
				xPct: 95,
				yPct: 5,
				side: 'top',
				heading: 'Edge datum',
				rows: [{ label: 'Value', value: '99' }],
				children: createRawSnippet(() => ({ render: () => '<div>Plot</div>' })),
			},
		});

		expect(document.getElementById('tip-flip')).toBeNull();

		await view.rerender({
			id: 'tip-flip',
			open: true,
			xPct: 95,
			yPct: 5,
			side: 'top',
			heading: 'Edge datum',
			rows: [{ label: 'Value', value: '99' }],
			children: createRawSnippet(() => ({ render: () => '<div>Plot</div>' })),
		});

		const tip = document.getElementById('tip-flip')!;
		expect(tip.dataset.side).toBe('bottom');
		expect(tip.dataset.avoidsAnchor).toBe('true');
		expect(tip.classList.contains('chart-tooltip--open')).toBe(true);
		const leftPx = Number.parseFloat(tip.style.left);
		const topPx = Number.parseFloat(tip.style.top);
		// Exact top-left placement: vw 320 - EDGE 8 - width 160 = 152, clear below anchor (y=20 + radius 10 + gap 12 = 42).
		expect(leftPx).toBe(152);
		expect(topPx).toBe(42);
	});

	it('moves to a clear side instead of overlaying the datum when top and bottom are tight', async () => {
		Object.defineProperty(window, 'innerWidth', { configurable: true, value: 600 });
		Object.defineProperty(window, 'innerHeight', { configurable: true, value: 140 });
		const origRect = HTMLElement.prototype.getBoundingClientRect;
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
			if (this.dataset.slot === 'chart-tooltip-wrap') {
				return { left: 0, top: 0, right: 600, bottom: 140, width: 600, height: 140, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
			}
			if (this.dataset.slot === 'chart-tooltip') {
				return { left: 0, top: 0, right: 150, bottom: 80, width: 150, height: 80, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
			}
			return origRect.call(this);
		});

		const view = render(ChartTooltip, {
			props: {
				id: 'tip-side',
				open: false,
				xPct: 30,
				yPct: 50,
				side: 'top',
				anchorRect: { x: 180, y: 50, width: 24, height: 40 },
				heading: 'Tight band',
				rows: [{ label: 'Value', value: '55' }],
				children: createRawSnippet(() => ({ render: () => '<div>Plot</div>' })),
			},
		});

		expect(document.getElementById('tip-side')).toBeNull();

		await view.rerender({
			id: 'tip-side',
			open: true,
			xPct: 30,
			yPct: 50,
			side: 'top',
			anchorRect: { x: 180, y: 50, width: 24, height: 40 },
			heading: 'Tight band',
			rows: [{ label: 'Value', value: '55' }],
			children: createRawSnippet(() => ({ render: () => '<div>Plot</div>' })),
		});

		const tip = document.getElementById('tip-side')!;
		expect(tip.dataset.side).toBe('right');
		expect(tip.dataset.avoidsAnchor).toBe('true');
		// Anchor right edge is 180 + 24 = 204; gap is 12 -> left must be 216 (zero overlap with anchor).
		expect(Number.parseFloat(tip.style.left)).toBe(216);
	});
});

describe('ChartDetails', () => {
	it('renders a standalone key/value breakdown list with heading, meta, rows, and action', () => {
		const rows: readonly ChartDetailRow[] = [
			{ label: 'Baseline', value: '12.4', colorVar: 'var(--chart-severity-0)' },
			{ label: 'Observed', value: '18.9', colorVar: 'var(--chart-severity-3)' },
		];
		const view = render(ChartDetails, {
			props: {
				heading: 'Window 08:00',
				meta: '40 readings',
				rows,
				action: { href: '/series/08', label: 'Open series' },
			},
		});

		const region = view.getByRole('region', { name: 'Window 08:00' });
		expect(region.dataset.slot).toBe('chart-details');
		expect(within(region).getByText('40 readings')).toBeInTheDocument();
		expect(within(region).getByText('Baseline')).toBeInTheDocument();
		expect(within(region).getByText('18.9')).toBeInTheDocument();
		expect(within(region).getByRole('link', { name: 'Open series' }).getAttribute('href')).toBe(
			'/series/08',
		);
	});

	it('tracks hover and keyboard navigation in interactive wrapper mode and closes on Escape', async () => {
		const view = render(ChartDetails, {
			props: {
				label: 'Hourly distribution',
				readings: sampleReadings,
				children: chartContent,
			},
		});

		const group = view.getByRole('group', { name: 'Hourly distribution' });
		const secondDatum = group.querySelector<HTMLElement>('[data-chart-datum="1"]')!;
		mockRect(group, { left: 0, top: 0, width: 200, height: 100 });
		mockRect(secondDatum, { left: 100, top: 20, width: 40, height: 20 });

		await fireEvent.pointerMove(secondDatum, { pointerType: 'mouse' });
		const tipId = group.getAttribute('aria-describedby');
		expect(tipId).toBeTruthy();
		const tooltip = document.getElementById(tipId!)!;
		expect(tooltip.textContent).toContain('09:00');
		expect(tooltip.textContent).toContain('4.8');

		await fireEvent.keyDown(group, { key: 'Home' });
		expect(tooltip.textContent).toContain('08:00');

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(group.getAttribute('aria-describedby')).toBeNull();
	});

	it('opens a non-dialog region breakdown on touch tap without using role="dialog"', async () => {
		const view = render(ChartDetails, {
			props: {
				label: 'Touch inspectable chart',
				readings: sampleReadings,
				children: chartContent,
			},
		});

		const group = view.getByRole('group', { name: 'Touch inspectable chart' });
		const secondDatum = group.querySelector<HTMLElement>('[data-chart-datum="1"]')!;
		mockRect(secondDatum, { left: 80, top: 120, width: 40, height: 24 });

		await fireEvent.pointerDown(secondDatum, { pointerType: 'touch', pointerId: 1 });
		await fireEvent.pointerUp(secondDatum, { pointerType: 'touch', pointerId: 1 });
		await fireEvent.click(secondDatum);

		const popover = document.querySelector<HTMLElement>('[data-slot="chart-details-popover"]');
		expect(popover).toBeInTheDocument();
		expect(popover?.getAttribute('role')).toBe('region');
		expect(document.querySelector('[role="dialog"]')).toBeNull();
		expect(popover?.textContent).toContain('09:00');
		expect(popover?.textContent).toContain('Inspect slot');

		await fireEvent.keyDown(document, { key: 'Escape' });
		expect(document.querySelector('[data-slot="chart-details-popover"]')).toBeNull();
	});

	it('returns focus after Escape without bringing the reading back as a tooltip', async () => {
		const view = render(ChartDetails, {
			props: { label: 'Touch inspectable chart', readings: sampleReadings, children: chartContent },
		});
		const group = view.getByRole('group', { name: 'Touch inspectable chart' });
		const datum = group.querySelector<HTMLElement>('[data-chart-datum="1"]')!;
		mockRect(datum, { left: 80, top: 120, width: 40, height: 24 });
		// A key press makes the returned focus visible in a browser.
		const matches = group.matches.bind(group);
		group.matches = (selector: string) => selector === ':focus-visible' || matches(selector);

		await fireEvent.pointerDown(datum, { pointerType: 'touch', pointerId: 1 });
		await fireEvent.pointerUp(datum, { pointerType: 'touch', pointerId: 1 });
		await fireEvent.click(datum);
		await vi.waitFor(() => expect(document.activeElement?.getAttribute('data-slot')).toBe('chart-details-popover'));
		await fireEvent.keyDown(document, { key: 'Escape' });

		expect(document.activeElement).toBe(group);
		expect(group.getAttribute('aria-describedby')).toBeNull();
		// Nothing is open, so the next Escape belongs to the enclosing sheet.
		const next = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
		group.dispatchEvent(next);
		expect(next.defaultPrevented).toBe(false);

		await fireEvent.focusIn(group);
		expect(group.getAttribute('aria-describedby')).not.toBeNull();
	});
});

describe('SeverityHourGrid & severity-scale.css', () => {
	it('exports ordered severity levels mapped to semantic CSS tokens', () => {
		expect(SEVERITY_LEVELS).toEqual([0, 1, 2, 3, 4]);
		for (const level of SEVERITY_LEVELS) {
			const step = severityStep(level);
			expect(step.fill).toBe(`var(--chart-severity-${level})`);
			expect(step.ink).toContain(`--chart-severity-ink-${level}`);
		}
		const css = readFileSync(join(process.cwd(), 'src/chart/severity-scale.css'), 'utf8');
		expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(css).toContain('--dataviz-heatmap-0');
		expect(css).toContain('forced-colors: active');
	});

	it('wraps HourGrid with optional ramp, readings inspection, and overflow scrollCue', async () => {
		let resizeCallback: (() => void) | undefined;
		vi.stubGlobal(
			'ResizeObserver',
			class {
				readonly targets = new Set<Element>();
				constructor(cb: (entries: { target: Element }[]) => void) {
					resizeCallback = () => cb([...this.targets].map((target) => ({ target })));
				}
				observe(target: Element) {
					this.targets.add(target);
				}
				unobserve(target: Element) {
					this.targets.delete(target);
				}
				disconnect() {}
			},
		);

		const view = render(SeverityHourGrid, {
			props: {
				label: 'Hourly severity matrix',
				columns: gridColumns,
				rows: gridRows,
				scale: gridScale,
				stateLabels: gridStates,
				readings: sampleReadings,
				showRamp: true,
				scrollCue: 'Scroll sideways to see all columns.',
			},
		});

		expect(view.container.querySelector('[data-slot="severity-hour-grid"]')).toBeInTheDocument();
		expect(view.container.querySelector('[data-slot="severity-ramp"]')).toBeInTheDocument();
		expect(view.getByRole('group', { name: 'Hourly severity matrix' })).toBeInTheDocument();
		expect(view.queryByText('Scroll sideways to see all columns.')).toBeNull();

		const scroller = view.getByRole('region', { name: 'Hourly severity matrix' });
		Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 200 });
		Object.defineProperty(scroller, 'scrollWidth', { configurable: true, value: 520 });
		resizeCallback?.();

		await vi.waitFor(() => {
			expect(view.getByText('Scroll sideways to see all columns.')).toBeInTheDocument();
		});
	});
});
