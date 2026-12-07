import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import type { ChartPlot } from './geometry.js';
import ChartLineSeriesFixture from './test-fixtures/ChartLineSeriesFixture.svelte';

describe('ChartLineSeries', () => {
	it('draws a centred dashed tick for a single-point reference series and for isolated reference points while keeping polylines per run', () => {
		let plot!: ChartPlot;
		const single = render(ChartLineSeriesFixture, {
			props: {
				reference: true,
				points: [{ x: 12, y: 50 }],
				onPlot: (next) => { plot = next; },
			},
		});
		const group = single.container.querySelector('[data-slot="chart-line-series"]')!;
		expect(group.getAttribute('data-reference')).toBe('true');
		expect(group.querySelectorAll('circle')).toHaveLength(0);
		expect(group.querySelectorAll('polyline')).toHaveLength(1);
		const ticks = group.querySelectorAll('line[data-slot="chart-reference-tick"]');
		expect(ticks).toHaveLength(1);
		const x1 = Number(ticks[0]!.getAttribute('x1'));
		const x2 = Number(ticks[0]!.getAttribute('x2'));
		const y1 = Number(ticks[0]!.getAttribute('y1'));
		const y2 = Number(ticks[0]!.getAttribute('y2'));
		expect(x2 - x1).toBeGreaterThanOrEqual(10);
		expect(y1).toBe(y2);
		expect((x1 + x2) / 2).toBeCloseTo(plot.x(12), 1);
		expect(y1).toBeCloseTo(plot.y(50), 1);

		// Mixed series: a 2-point segment, a null gap, then an isolated single point.
		const mixed = render(ChartLineSeriesFixture, {
			props: {
				reference: true,
				points: [
					{ x: 0, y: 20 },
					{ x: 6, y: 40 },
					{ x: 12, y: null },
					{ x: 18, y: 60 },
				],
			},
		});
		const mixedGroup = mixed.container.querySelector('[data-slot="chart-line-series"]')!;
		expect(mixedGroup.querySelectorAll('polyline')).toHaveLength(2);
		expect(mixedGroup.querySelectorAll('line[data-slot="chart-reference-tick"]')).toHaveLength(1);
	});

	it('keeps markers and polylines and omits reference ticks for a single-point primary series', () => {
		const primary = render(ChartLineSeriesFixture, {
			props: {
				reference: false,
				points: [{ x: 12, y: 50 }],
			},
		});
		const group = primary.container.querySelector('[data-slot="chart-line-series"]')!;
		expect(group.querySelectorAll('polyline')).toHaveLength(1);
		expect(group.querySelectorAll('circle')).toHaveLength(1);
		expect(group.querySelectorAll('line[data-slot="chart-reference-tick"]')).toHaveLength(0);
	});
});
