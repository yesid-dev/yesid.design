/**
 * Shared smart floating placement geometry for chart tooltips, map hover cards,
 * and metric/KPI popovers. Picks a clear side around an anchor point or bounding
 * box so floating surfaces never cover the inspected datum or clip off-screen.
 */

export type FloatingSide = 'top' | 'bottom' | 'left' | 'right';

export interface FloatingRect {
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}

export interface FloatingPointAnchor {
	readonly x: number;
	readonly y: number;
	/** Clearance radius around the point center in CSS pixels. Defaults to `10`. */
	readonly radius?: number;
}

export type FloatingAnchor = FloatingPointAnchor | FloatingRect;

export interface FloatingPlacementInput {
	/** Anchor point (with optional radius) or full bounding box to keep uncovered. */
	readonly anchor: FloatingAnchor;
	/** Measured width and height of the floating surface in CSS pixels. */
	readonly surface: { readonly width: number; readonly height: number };
	/** Available viewport or container bounds in the same coordinate space as `anchor`. */
	readonly bounds: FloatingRect;
	/** First side to attempt before trying opposite and perpendicular sides. Defaults to `'top'`. */
	readonly preferredSide?: FloatingSide;
	/** Minimum gap in pixels between the anchor box and the floating surface. Defaults to `12`. */
	readonly gap?: number;
	/** Minimum margin in pixels inside `bounds`. Defaults to `8`. */
	readonly edgePadding?: number;
	/** Optional obstacle rectangles (such as map controls or legends) to avoid when possible. */
	readonly obstacles?: readonly FloatingRect[];
}

export interface FloatingPlacementResult {
	readonly x: number;
	readonly y: number;
	readonly side: FloatingSide;
	/** True when the placed rectangle does not intersect the anchor exclusion box. */
	readonly avoidsAnchor: boolean;
}

interface Candidate {
	readonly x: number;
	readonly y: number;
	readonly side: FloatingSide;
}

const SIDE_ORDERS: Record<FloatingSide, readonly FloatingSide[]> = {
	top: ['top', 'bottom', 'right', 'left'],
	bottom: ['bottom', 'top', 'right', 'left'],
	right: ['right', 'left', 'top', 'bottom'],
	left: ['left', 'right', 'top', 'bottom'],
};

function clamp(value: number, min: number, max: number): number {
	if (max < min) return min;
	return Math.min(Math.max(value, min), max);
}

function isRectAnchor(anchor: FloatingAnchor): anchor is FloatingRect {
	return 'width' in anchor && 'height' in anchor;
}

function normalizeAnchorBox(anchor: FloatingAnchor): FloatingRect {
	if (isRectAnchor(anchor)) {
		return {
			x: anchor.x,
			y: anchor.y,
			width: Math.max(0, anchor.width),
			height: Math.max(0, anchor.height),
		};
	}
	const radius = Number.isFinite(anchor.radius) ? Math.max(0, anchor.radius ?? 10) : 10;
	return {
		x: anchor.x - radius,
		y: anchor.y - radius,
		width: radius * 2,
		height: radius * 2,
	};
}

function overlapArea(a: FloatingRect, b: FloatingRect): number {
	const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
	if (ox <= 0) return 0;
	const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
	if (oy <= 0) return 0;
	return ox * oy;
}

function totalObstacleOverlap(rect: FloatingRect, obstacles: readonly FloatingRect[]): number {
	let area = 0;
	for (const obstacle of obstacles) {
		area += overlapArea(rect, obstacle);
	}
	return area;
}

function fitsWithin(
	rect: FloatingRect,
	minX: number,
	minY: number,
	rightBound: number,
	bottomBound: number,
): boolean {
	return (
		rect.x >= minX - 0.5 &&
		rect.y >= minY - 0.5 &&
		rect.x + rect.width <= rightBound + 0.5 &&
		rect.y + rect.height <= bottomBound + 0.5
	);
}

function centerDistanceSq(a: FloatingRect, b: FloatingRect): number {
	const dx = a.x + a.width / 2 - (b.x + b.width / 2);
	const dy = a.y + a.height / 2 - (b.y + b.height / 2);
	return dx * dx + dy * dy;
}

/**
 * Computes a clean top-left `(x, y)` placement and resolved side for a floating
 * tooltip, popover, or hover card so it stays within `bounds` and avoids covering
 * the anchor datum or point.
 */
export function placeFloatingSurface(input: FloatingPlacementInput): FloatingPlacementResult {
	const {
		anchor,
		surface,
		bounds,
		preferredSide = 'top',
		gap: rawGap = 12,
		edgePadding: rawEdge = 8,
		obstacles = [],
	} = input;

	const gap = Number.isFinite(rawGap) ? Math.max(0, rawGap) : 12;
	const edge = Number.isFinite(rawEdge) ? Math.max(0, rawEdge) : 8;
	const sw = Math.max(0, surface.width);
	const sh = Math.max(0, surface.height);

	const anchorBox = normalizeAnchorBox(anchor);
	const anchorCenterX = anchorBox.x + anchorBox.width / 2;
	const anchorCenterY = anchorBox.y + anchorBox.height / 2;

	const minX = bounds.x + edge;
	const minY = bounds.y + edge;
	const rightBound = bounds.x + bounds.width - edge;
	const bottomBound = bounds.y + bounds.height - edge;
	const maxX = Math.max(minX, rightBound - sw);
	const maxY = Math.max(minY, bottomBound - sh);

	const sideOrder = SIDE_ORDERS[preferredSide];
	const candidates: Candidate[] = [];

	// 1. Centered cardinal placements in preference order (clamping only the cross-axis).
	for (const side of sideOrder) {
		if (side === 'top') {
			candidates.push({
				side,
				x: clamp(anchorCenterX - sw / 2, minX, maxX),
				y: anchorBox.y - gap - sh,
			});
		} else if (side === 'bottom') {
			candidates.push({
				side,
				x: clamp(anchorCenterX - sw / 2, minX, maxX),
				y: anchorBox.y + anchorBox.height + gap,
			});
		} else if (side === 'right') {
			candidates.push({
				side,
				x: anchorBox.x + anchorBox.width + gap,
				y: clamp(anchorCenterY - sh / 2, minY, maxY),
			});
		} else {
			candidates.push({
				side,
				x: anchorBox.x - gap - sw,
				y: clamp(anchorCenterY - sh / 2, minY, maxY),
			});
		}
	}

	// 2. Obstacle-shifted cardinal placements (keep preferred side while sliding clear of obstacles).
	if (obstacles.length > 0) {
		for (const side of sideOrder) {
			if (side === 'top' || side === 'bottom') {
				const y = side === 'top' ? anchorBox.y - gap - sh : anchorBox.y + anchorBox.height + gap;
				for (const obs of obstacles) {
					candidates.push({ side, x: clamp(obs.x - gap - sw, minX, maxX), y });
					candidates.push({ side, x: clamp(obs.x + obs.width + gap, minX, maxX), y });
				}
			} else {
				const x = side === 'left' ? anchorBox.x - gap - sw : anchorBox.x + anchorBox.width + gap;
				for (const obs of obstacles) {
					candidates.push({ side, x, y: clamp(obs.y - gap - sh, minY, maxY) });
					candidates.push({ side, x, y: clamp(obs.y + obs.height + gap, minY, maxY) });
				}
			}
		}
	}

	// 3. Diagonal corner placements clear of the anchor on both axes.
	const diagonals: readonly Candidate[] = [
		{ side: 'top', x: anchorBox.x + anchorBox.width + gap, y: anchorBox.y - gap - sh },
		{ side: 'top', x: anchorBox.x - gap - sw, y: anchorBox.y - gap - sh },
		{ side: 'bottom', x: anchorBox.x + anchorBox.width + gap, y: anchorBox.y + anchorBox.height + gap },
		{ side: 'bottom', x: anchorBox.x - gap - sw, y: anchorBox.y + anchorBox.height + gap },
	];
	candidates.push(...diagonals);

	// Tier 1: fits inside bounds, zero overlap with anchor, zero overlap with obstacles.
	for (const candidate of candidates) {
		const rect: FloatingRect = { x: candidate.x, y: candidate.y, width: sw, height: sh };
		if (
			fitsWithin(rect, minX, minY, rightBound, bottomBound) &&
			overlapArea(rect, anchorBox) === 0 &&
			totalObstacleOverlap(rect, obstacles) === 0
		) {
			return { x: candidate.x, y: candidate.y, side: candidate.side, avoidsAnchor: true };
		}
	}

	// Tier 2: fits inside bounds, zero overlap with anchor, lowest obstacle overlap.
	let bestTier2: { candidate: Candidate; obsArea: number } | null = null;
	for (const candidate of candidates) {
		const rect: FloatingRect = { x: candidate.x, y: candidate.y, width: sw, height: sh };
		if (fitsWithin(rect, minX, minY, rightBound, bottomBound) && overlapArea(rect, anchorBox) === 0) {
			const obsArea = totalObstacleOverlap(rect, obstacles);
			if (!bestTier2 || obsArea < bestTier2.obsArea) {
				bestTier2 = { candidate, obsArea };
			}
		}
	}
	if (bestTier2) {
		return {
			x: bestTier2.candidate.x,
			y: bestTier2.candidate.y,
			side: bestTier2.candidate.side,
			avoidsAnchor: true,
		};
	}

	// Tier 3: tight viewport fallback. Evaluate clamped cardinal + corner positions and
	// pick zero (or minimum) anchor overlap first, then minimum obstacle overlap, then
	// greatest distance from the anchor center so the point stays visible.
	const topLeft: Candidate = { side: 'top', x: minX, y: minY };
	const fallbackCandidates: Candidate[] = [
		...sideOrder.map((side) => {
			if (side === 'top') {
				return { side, x: clamp(anchorCenterX - sw / 2, minX, maxX), y: clamp(anchorBox.y - gap - sh, minY, maxY) };
			}
			if (side === 'bottom') {
				return {
					side,
					x: clamp(anchorCenterX - sw / 2, minX, maxX),
					y: clamp(anchorBox.y + anchorBox.height + gap, minY, maxY),
				};
			}
			if (side === 'right') {
				return {
					side,
					x: clamp(anchorBox.x + anchorBox.width + gap, minX, maxX),
					y: clamp(anchorCenterY - sh / 2, minY, maxY),
				};
			}
			return {
				side,
				x: clamp(anchorBox.x - gap - sw, minX, maxX),
				y: clamp(anchorCenterY - sh / 2, minY, maxY),
			};
		}),
		topLeft,
		{ side: 'top', x: maxX, y: minY },
		{ side: 'bottom', x: minX, y: maxY },
		{ side: 'bottom', x: maxX, y: maxY },
	];

	let best = fallbackCandidates[0] ?? topLeft;
	let bestAnchorArea = Number.POSITIVE_INFINITY;
	let bestObsArea = Number.POSITIVE_INFINITY;
	let bestDist = -1;

	for (const candidate of fallbackCandidates) {
		const rect: FloatingRect = { x: candidate.x, y: candidate.y, width: sw, height: sh };
		const aArea = overlapArea(rect, anchorBox);
		const oArea = totalObstacleOverlap(rect, obstacles);
		const dist = centerDistanceSq(rect, anchorBox);
		const better =
			aArea < bestAnchorArea - 0.5 ||
			(Math.abs(aArea - bestAnchorArea) <= 0.5 &&
				(oArea < bestObsArea - 0.5 ||
					(Math.abs(oArea - bestObsArea) <= 0.5 && dist > bestDist)));
		if (better) {
			best = candidate;
			bestAnchorArea = aArea;
			bestObsArea = oArea;
			bestDist = dist;
		}
	}

	return {
		x: best.x,
		y: best.y,
		side: best.side,
		avoidsAnchor: bestAnchorArea === 0,
	};
}
