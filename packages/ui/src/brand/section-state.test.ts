import { cleanup, render } from '@testing-library/svelte';
import { createRawSnippet, tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { themeBootScript } from '../head/boot.js';
import CollapsibleSection from './CollapsibleSection.svelte';
import SectionCard from './SectionCard.svelte';
import { SECTIONS_CHOICE_KEY, SECTIONS_READY_EVENT, sectionStartsOpen } from './section-state.js';

const root = document.documentElement;
const children = createRawSnippet(() => ({ render: () => '<p id="inside">Body</p>' }));
/** A control and a second content section make the bulk choice apply. */
const PEERS = '<div data-sections-control data-sections-ready></div><div data-section-bulk></div>';

/** What a reader or assistive technology gets from the first section on the page. */
function shown() {
	const box = document.querySelector('.section-card > [data-slot="collapsible"]')!;
	const trigger = box.querySelector('[data-section-trigger]')!;
	const body = box.querySelector(':scope > [data-slot="collapsible-content"]')!;
	const read = (node: Element) => ['data-state', 'aria-expanded', 'inert', 'aria-hidden'].map((name) => node.getAttribute(name));
	return { box: read(box), trigger: read(trigger), body: read(body), open: trigger.getAttribute('aria-expanded') === 'true' };
}

function reset() {
	cleanup();
	document.body.innerHTML = '';
	document.dispatchEvent(new Event(SECTIONS_READY_EVENT));
	localStorage.clear();
	history.replaceState(null, '', location.pathname);
	for (const name of root.getAttributeNames()) if (name.startsWith('data-sections')) root.removeAttribute(name);
}

beforeEach(() => {
	reset();
	vi.spyOn(document, 'readyState', 'get').mockReturnValue('complete');
});
afterEach(() => {
	vi.unstubAllGlobals();
	reset();
	vi.restoreAllMocks();
});

type Section = { open?: boolean; firstVisitClosed?: boolean; independent?: boolean } & Record<string, unknown>;

/** The section as served, after the boot script and before hydration. */
function beforeHydration({ independent = false, ...props }: Section) {
	const { container } = render(SectionCard, { props: { title: 'Section', children, ...props, bulk: !independent, initialized: false } });
	const html = container.innerHTML;
	cleanup();
	document.body.innerHTML = html + PEERS;
	new Function(themeBootScript)();
	const state = shown();
	document.body.innerHTML = '';
	document.dispatchEvent(new Event(SECTIONS_READY_EVENT));
	return state;
}

/** The section once its component runs, with the choice the boot script published. */
async function afterHydration(props: Section) {
	document.body.insertAdjacentHTML('beforeend', PEERS);
	render(CollapsibleSection, { props: { title: 'Section', children, ...props } });
	await tick();
	return shown();
}

const flags = [false, true];
const cases = [null, 'collapsed', 'expanded', '{broken', 'blocked'].flatMap((choice) => flags.flatMap((open) => flags.flatMap((firstVisitClosed) =>
	flags.flatMap((independent) => flags.map((linked) => ({ choice, open, firstVisitClosed, independent, linked }))))));

/** D15 in the reader's terms, written apart from the module it checks. */
function expectedOpen({ choice, open, firstVisitClosed, independent, linked }: (typeof cases)[number]): boolean {
	if (linked) return true;
	if (independent) return open;
	if (choice === 'collapsed') return false;
	if (choice === 'expanded') return true;
	if (firstVisitClosed) return false;
	return choice === 'blocked' ? open : true;
}

it.each(cases)('follows D15 before and after hydration: %o', async (example) => {
	const { choice, linked, ...props } = example;
	if (choice === 'blocked') vi.stubGlobal('localStorage', { getItem() { throw new DOMException('Blocked', 'SecurityError'); } });
	else if (choice !== null) localStorage.setItem(SECTIONS_CHOICE_KEY, choice);
	if (linked) history.replaceState(null, '', '#inside');
	const before = beforeHydration(props);
	expect(before.open).toBe(expectedOpen(example));
	expect(await afterHydration(props)).toEqual(before);
});

const shapes = (['default', 'article-summary'] as const).flatMap((headerVariant) => flags.flatMap((permalink) =>
	flags.map((described) => ({ headerVariant, permalink, described }))));

it.each(shapes)('finds the button of every header shape: %o', async ({ headerVariant, permalink, described }) => {
	localStorage.setItem(SECTIONS_CHOICE_KEY, 'collapsed');
	const text = createRawSnippet(() => ({ render: () => '<p>Text</p>' }));
	const props = {
		headerVariant, permalink, open: false, anchor: 'section', permalinkLabel: 'Link to this section',
		...(described ? { subtitle: 'Subtitle', summary: text, headerActions: text, index: 0 } : {}),
	};
	const before = beforeHydration(props);
	expect(before.open).toBe(false);
	expect(await afterHydration(props)).toEqual(before);
});

it('marks a nested section and its parent independently', () => {
	const nested = render(SectionCard, { props: { title: 'Inner', open: false, bulk: true, initialized: false } });
	const inner = nested.container.innerHTML;
	cleanup();
	const { container } = render(SectionCard, {
		props: { title: 'Outer', bulk: true, initialized: false, children: createRawSnippet(() => ({ render: () => `<section>${inner}</section>` })) },
	});
	const html = container.innerHTML;
	cleanup();
	document.body.innerHTML = html;
	new Function(themeBootScript)();
	expect([...document.querySelectorAll('[data-section-trigger]')].map((node) => node.getAttribute('aria-expanded'))).toEqual(['true', 'false']);
});

describe('sectionStartsOpen', () => {
	const section = () => document.body.appendChild(Object.assign(document.createElement('div'), { className: 'section-card' }));
	const content = { open: true, bulk: true, firstVisitClosed: false };

	it.each([
		['the default without a bulk control', { ...content, open: false }, {}, false, false],
		['the default without storage', { ...content, open: false }, {}, true, false],
		['a saved Collapse all', content, { sectionsChoice: 'collapsed', sectionsSaved: '' }, true, false],
		['a saved Expand all over a closed first visit', { ...content, firstVisitClosed: true }, { sectionsChoice: 'expanded', sectionsSaved: '' }, true, true],
		['a closed first visit', { ...content, firstVisitClosed: true }, { sectionsChoice: 'expanded' }, true, false],
		['its own state when independent', { ...content, bulk: false }, { sectionsChoice: 'collapsed', sectionsSaved: '' }, true, true],
	] as const)('follows %s', (_name, defaults, choice, available, open) => {
		Object.assign(root.dataset, choice);
		expect(sectionStartsOpen(section(), defaults, available)).toBe(open);
	});

	it('opens for a fragment target or after a failed start, whatever the choice', () => {
		Object.assign(root.dataset, { sectionsChoice: 'collapsed', sectionsSaved: '' });
		const target = section();
		target.id = 'chosen';
		history.replaceState(null, '', '#chosen');
		expect(sectionStartsOpen(target, content, true)).toBe(true);
		history.replaceState(null, '', location.pathname);
		expect(sectionStartsOpen(target, content, true)).toBe(false);
		target.setAttribute('data-section-fallback', '');
		expect(sectionStartsOpen(target, content, true)).toBe(true);
	});
});
