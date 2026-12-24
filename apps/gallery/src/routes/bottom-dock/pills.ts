/** Which floating pills the page shows: rail pills, then the contents pill. */
export const PILLS = {
	contents: { rails: 0, contents: true, showPill: true },
	rail: { rails: 1, contents: false, showPill: true },
	rails: { rails: 2, contents: false, showPill: true },
	'contents-rail': { rails: 1, contents: true, showPill: true },
	'contents-rails': { rails: 2, contents: true, showPill: true },
	/** The page opens the rail from its own button, so only the contents pill floats. */
	'contents-hidden-rail': { rails: 1, contents: true, showPill: false },
} as const;

export type PillSet = keyof typeof PILLS;
