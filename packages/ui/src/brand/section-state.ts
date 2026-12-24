/**
 * How collapsible sections open (decision D15), for both of its callers: the Svelte sections
 * import it, and `tools/build-boot.ts` serializes the whole file into the theme boot script, which
 * runs before first paint. Keep it free of imports.
 */

export const SECTIONS_CHOICE_KEY = 'sections-choice';
export const SECTIONS_READY_EVENT = '@yesid/ui/sections-ready';
/** Bulk actions need a control and at least this many content sections. */
export const BULK_SECTIONS_MIN = 2;

export interface SectionDefaults {
	/** The section's own `open`. */
	open: boolean;
	/** Whether it follows the bulk choice: a collapsible section that is not `independent`. */
	bulk: boolean;
	firstVisitClosed: boolean;
}

export function hasBulkSections(): boolean {
	return !!document.querySelector('[data-sections-control]') && document.querySelectorAll('[data-section-bulk]').length >= BULK_SECTIONS_MIN;
}

/** Publishes the stored bulk choice on `<html>`; without storage access there is none. */
export function readSectionsChoice(root: HTMLElement): void {
	delete root.dataset.sectionsChoice;
	delete root.dataset.sectionsSaved;
	try {
		const choice = localStorage.getItem(SECTIONS_CHOICE_KEY);
		root.dataset.sectionsChoice = choice === 'collapsed' ? 'collapsed' : 'expanded';
		if (choice === 'collapsed' || choice === 'expanded') root.dataset.sectionsSaved = '';
	} catch {}
}

/** The element the URL fragment names: an ID or a `data-toc`, or the section card inside it. */
export function sectionFragmentTarget(): Element | null {
	let id = '';
	try { id = decodeURIComponent(location.hash.slice(1)); } catch {}
	if (!id) return null;
	const target = document.getElementById(id) ?? [...document.querySelectorAll('[data-toc]')].find((node) => node.getAttribute('data-toc') === id);
	if (!target) return null;
	return target.matches('.section-card') ? target : target.querySelector('.section-card') ?? target;
}

/** Whether a section starts open. Never writes a visitor's choice. */
export function sectionStartsOpen(
	section: Element,
	defaults: SectionDefaults,
	bulkAvailable = hasBulkSections(),
	target = sectionFragmentTarget(),
): boolean {
	if (section.hasAttribute('data-section-fallback')) return true;
	if (target && section.contains(target)) return true;
	if (!defaults.bulk || !bulkAvailable) return defaults.open;
	const { sectionsChoice, sectionsSaved } = document.documentElement.dataset;
	if (defaults.firstVisitClosed && sectionsSaved === undefined) return false;
	return sectionsChoice ? sectionsChoice === 'expanded' : defaults.open;
}

/** Puts server markup in the state `SectionCard` renders after hydration. */
function markSection(section: Element, open: boolean, fallback = false): void {
	const state = open ? 'open' : 'closed';
	section.setAttribute('data-section-initial', state);
	if (fallback) section.setAttribute('data-section-fallback', '');
	const box = section.querySelector<HTMLElement>(':scope > [data-slot="collapsible"]');
	if (!box) return;
	const body = box.querySelector<HTMLElement>(':scope > [data-slot="collapsible-content"]');
	// By ownership, not by path, as header variants wrap the button. The body is never searched: it can
	// hold other sections, and this runs on every batch of streamed HTML.
	let trigger: HTMLElement | undefined;
	for (const part of box.children) {
		if (part === body || trigger) continue;
		trigger = [part, ...part.querySelectorAll('[data-section-trigger]')].find((node): node is HTMLElement =>
			node.matches('[data-section-trigger]') && node.closest('[data-slot="collapsible"]') === box);
	}
	if (!open && body?.contains(document.activeElement)) trigger?.focus();
	box.dataset.state = state;
	if (trigger) {
		trigger.setAttribute('aria-expanded', String(open));
		trigger.dataset.state = state;
	}
	if (body) {
		body.dataset.state = state;
		body.toggleAttribute('inert', !open);
		if (open) body.removeAttribute('aria-hidden');
		else body.setAttribute('aria-hidden', 'true');
	}
}

/** Puts pending bulk controls in the state `SectionsToggle` renders, disabled until they hydrate. */
function markControls(controls: string, collapsed: boolean, fallback = false): void {
	document.documentElement.toggleAttribute('data-sections-collapsed', collapsed);
	for (const control of document.querySelectorAll<HTMLElement>(controls)) {
		if (fallback) control.setAttribute('data-sections-fallback', '');
		const button = control.querySelector('button');
		const label = control.querySelector('.sections-label');
		const name = collapsed ? control.dataset.expandLabel : control.dataset.collapseLabel;
		if (button) {
			button.dataset.collapsed = String(collapsed);
			button.disabled = true;
			if (name !== undefined) button.setAttribute('aria-label', name);
			const title = collapsed ? control.dataset.expandTitle : control.dataset.collapseTitle;
			if (title !== undefined) button.title = title;
		}
		if (label && name !== undefined && label.textContent !== name) label.textContent = name;
	}
}

/**
 * Applies section geometry while the page parses and until every section and control hydrates. If
 * startup fails or takes five seconds, pending sections open so their content stays readable.
 * `serverAvailable` is the server's `hasBulkSections`, true before the later sections are parsed.
 */
export function bootSections(root: HTMLElement, serverAvailable: boolean): void {
	const cards = '.section-card:not([data-section-ready])';
	const controls = '[data-sections-control]:not([data-sections-ready])';
	let observer: MutationObserver | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let recovering = false;
	let finished = false;
	const revealPending = () => {
		for (const section of document.querySelectorAll(cards)) markSection(section, true, true);
		markControls(controls, false, true);
	};
	const finishIfReady = () => {
		if (finished || document.readyState === 'loading' || document.querySelector(cards + ', ' + controls)) return;
		finished = true;
		clearTimeout(timer);
		try { observer?.disconnect(); } catch {}
		root.removeAttribute('data-sections-recovering');
		window.removeEventListener('error', onError, true);
		window.removeEventListener('unhandledrejection', recover);
		document.removeEventListener('readystatechange', refresh);
		document.removeEventListener(SECTIONS_READY_EVENT, refresh);
	};
	const recover = () => {
		if (finished) return;
		try { finishIfReady(); } catch {}
		if (finished) return;
		recovering = true;
		root.dataset.sectionsRecovering = '';
		try { revealPending(); } catch {}
	};
	const onError = (event: Event) => {
		if (event instanceof ErrorEvent) { recover(); return; }
		// Optional scripts cannot prevent hydration. Only failed app modules need the readable fallback.
		const target = event.target as Element | null;
		const source = target?.tagName === 'SCRIPT' && (target as HTMLScriptElement).type === 'module' ? (target as HTMLScriptElement).src
			: target?.tagName === 'LINK' && (target as HTMLLinkElement).relList.contains('modulepreload') ? (target as HTMLLinkElement).href : null;
		if (!source) return;
		try {
			const url = new URL(source, document.baseURI);
			if (url.origin === location.origin && url.pathname.startsWith('/_app/')) recover();
		} catch {}
	};
	const prepare = () => {
		const available = (document.readyState === 'loading' && serverAvailable) || hasBulkSections();
		root.toggleAttribute('data-sections-available', available);
		const target = sectionFragmentTarget();
		for (const section of document.querySelectorAll(cards)) {
			markSection(section, sectionStartsOpen(section, {
				open: section.getAttribute('data-section-default') !== 'closed',
				bulk: section.hasAttribute('data-section-bulk'),
				firstVisitClosed: section.hasAttribute('data-section-first-visit-closed'),
			}, available, target));
		}
		const sections = [...document.querySelectorAll('[data-section-bulk]')];
		const collapsed = sections.length
			? sections.every((section) => section.getAttribute('data-section-initial') === 'closed')
			: root.dataset.sectionsChoice === 'collapsed';
		markControls(controls, available && collapsed);
	};
	const refresh = () => {
		if (finished) return;
		try {
			if (recovering) revealPending();
			else prepare();
			finishIfReady();
		} catch { recover(); }
	};
	readSectionsChoice(root);
	window.addEventListener('storage', (event) => {
		if (event.key !== SECTIONS_CHOICE_KEY && event.key !== null) return;
		readSectionsChoice(root);
		if (!finished) refresh();
	});
	root.toggleAttribute('data-sections-available', serverAvailable);
	if (!serverAvailable && !document.querySelector(cards + ', ' + controls)) {
		finished = true;
		return;
	}
	try {
		window.addEventListener('error', onError, true);
		window.addEventListener('unhandledrejection', recover);
		document.addEventListener('readystatechange', refresh);
		document.addEventListener(SECTIONS_READY_EVENT, refresh);
		timer = setTimeout(recover, 5000);
		const relevant = (node: Node) => node instanceof Element
			&& (node.matches('.section-card, [data-sections-control]') || !!node.querySelector('.section-card, [data-sections-control]'));
		observer = new MutationObserver((records) => {
			try {
				if (document.readyState === 'loading' || records.some((record) => record.type === 'attributes' || [...record.addedNodes, ...record.removedNodes].some(relevant))) refresh();
			} catch { recover(); }
		});
		observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-section-ready', 'data-sections-ready'] });
		refresh();
	} catch { recover(); }
}
