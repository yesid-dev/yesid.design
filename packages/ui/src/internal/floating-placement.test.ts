import { describe, expect, it } from 'vitest';
import { placeFloatingSurface, type FloatingRect } from './floating-placement.js';

function intersects(a: FloatingRect, b: FloatingRect): boolean {
	return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

describe('placeFloatingSurface', () => {
	const viewport: FloatingRect = { x: 0, y: 0, width: 800, height: 600 };

	it('places above a point anchor with full radius + gap clearance by default', () => {
		const result = placeFloatingSurface({
			anchor: { x: 400, y: 300, radius: 10 },
			surface: { width: 160, height: 60 },
			bounds: viewport,
			preferredSide: 'top',
			gap: 12,
		});

		expect(result.side).toBe('top');
		expect(result.avoidsAnchor).toBe(true);
		expect(result.x).toBe(320);
		// Anchor top edge is 300 - 10 = 290; tooltip bottom edge is 290 - 12 = 278; top is 278 - 60 = 218.
		expect(result.y).toBe(218);
		expect(
			intersects(
				{ x: result.x, y: result.y, width: 160, height: 60 },
				{ x: 390, y: 290, width: 20, height: 20 },
			),
		).toBe(false);
	});

	it('flips from top to bottom near the top edge without overlapping the anchor', () => {
		const result = placeFloatingSurface({
			anchor: { x: 300, y: 20, radius: 8 },
			surface: { width: 160, height: 60 },
			bounds: { x: 0, y: 0, width: 320, height: 480 },
			preferredSide: 'top',
			gap: 12,
			edgePadding: 8,
		});

		expect(result.side).toBe('bottom');
		expect(result.avoidsAnchor).toBe(true);
		expect(result.x).toBe(152); // 320 - 8 - 160
		expect(result.y).toBe(40); // 20 + 8 + 12
	});

	it('switches to the side when neither top nor bottom fits instead of clamping onto the point', () => {
		const result = placeFloatingSurface({
			anchor: { x: 200, y: 70, radius: 10 },
			surface: { width: 150, height: 80 },
			bounds: { x: 0, y: 0, width: 600, height: 140 },
			preferredSide: 'top',
			gap: 12,
			edgePadding: 8,
		});

		expect(result.side).toBe('right');
		expect(result.avoidsAnchor).toBe(true);
		expect(result.x).toBe(222); // 200 + 10 + 12
		expect(
			intersects(
				{ x: result.x, y: result.y, width: 150, height: 80 },
				{ x: 190, y: 60, width: 20, height: 20 },
			),
		).toBe(false);
	});

	it('clears a full bounding-box datum (e.g. tall bar or grid cell) completely', () => {
		const bar: FloatingRect = { x: 180, y: 120, width: 48, height: 140 };
		const result = placeFloatingSurface({
			anchor: bar,
			surface: { width: 180, height: 70 },
			bounds: viewport,
			preferredSide: 'top',
			gap: 12,
		});

		expect(result.side).toBe('top');
		expect(result.avoidsAnchor).toBe(true);
		expect(result.y + 70).toBeLessThanOrEqual(bar.y - 12);
		expect(intersects({ x: result.x, y: result.y, width: 180, height: 70 }, bar)).toBe(false);
	});

	it('avoids map/chart obstacles such as controls or legends when another clear side exists', () => {
		const legendObstacle: FloatingRect = { x: 300, y: 150, width: 220, height: 140 };
		const result = placeFloatingSurface({
			anchor: { x: 400, y: 310, radius: 10 },
			surface: { width: 180, height: 70 },
			bounds: viewport,
			preferredSide: 'top',
			gap: 12,
			obstacles: [legendObstacle],
		});

		expect(result.avoidsAnchor).toBe(true);
		expect(result.side).toBe('bottom');
		expect(
			intersects({ x: result.x, y: result.y, width: 180, height: 70 }, legendObstacle),
		).toBe(false);
	});

	it('stays strictly clear of the anchor in corners on narrow screens', () => {
		const anchor: FloatingRect = { x: 340, y: 540, width: 24, height: 24 };
		const result = placeFloatingSurface({
			anchor,
			surface: { width: 220, height: 100 },
			bounds: { x: 0, y: 0, width: 390, height: 600 },
			preferredSide: 'bottom',
			gap: 12,
			edgePadding: 8,
		});

		expect(result.side).toBe('top');
		expect(result.avoidsAnchor).toBe(true);
		expect(result.x).toBeGreaterThanOrEqual(8);
		expect(result.x + 220).toBeLessThanOrEqual(382);
		expect(result.y + 100).toBeLessThanOrEqual(anchor.y - 12);
		expect(intersects({ x: result.x, y: result.y, width: 220, height: 100 }, anchor)).toBe(false);
	});
});
