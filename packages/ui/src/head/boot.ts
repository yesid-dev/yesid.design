import { FRAME_RAIL_MIN_REM } from '../layout/frame-rail-layout.js';
import { footerBalanceBootSource, sectionStateBootSource } from './boot-sources.js';
import { hasBulkSectionsInHtml } from './section-eligibility.js';

function minifyBootScript(source: string): string {
	return source
		.split('\n')
		.map((line) => line.trim())
		.filter((line) => line && !line.startsWith('//'))
		.join(' ');
}

/** Runs before first paint to apply theme, AppFrame rail layout and section geometry.
 * `bun tools/build-boot.ts` regenerates the inlined modules and this text's CSP hash in `boot.json`.
 */
export const themeBootScript = minifyBootScript(`(() => {
	const root = document.documentElement;
	let theme = null;
	try { theme = localStorage.getItem('theme'); } catch {}
	root.dataset.theme = theme === 'light' ? 'light' : 'dark';
	const measureAppFrameRails = () => {
		const rem = parseFloat(getComputedStyle(root).fontSize);
		if (rem > 0) root.dataset.appFrameRails = innerWidth >= ${FRAME_RAIL_MIN_REM} * rem ? 'paired' : 'compact';
	};
	let discoverFooters = () => {};
	if (document.currentScript?.hasAttribute('data-balanced-footers')) {
		${footerBalanceBootSource}
		try { discoverFooters = bootFooterBalance(root); } catch {}
	}
	// The boot script runs before the head stylesheets. Measure in the first rendering frame.
	requestAnimationFrame(() => {
		measureAppFrameRails();
		discoverFooters();
	});
	addEventListener('resize', () => {
		if (document.querySelector('[data-slot="app-frame"]:not([data-rail-layout])')) measureAppFrameRails();
	});
	${sectionStateBootSource}
	bootSections(root, !!document.currentScript?.hasAttribute('data-sections-available'));
	addEventListener('pagereveal', event => event.viewTransition?.ready.catch(() => {}));
})();`);

/** Replaces `%yesid.themeBoot%` in app.html with the boot script; call it from `transformPageChunk`. */
export function injectThemeBoot(html: string): string {
	// SSR eligibility lets the first card use its final geometry even while later HTML is parsing.
	const eligibility = hasBulkSectionsInHtml(html) ? ' data-sections-available' : '';
	const balancedFooters = html.includes('data-balanced-blocks') ? ' data-balanced-footers' : '';
	return html.replace('%yesid.themeBoot%', () => `<script${eligibility}${balancedFooters}>${themeBootScript}</script>`);
}
