import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Dashboard from './index.js';
import AbsentValueInSheetFixture from './test-fixtures/AbsentValueInSheetFixture.svelte';
import RefreshAndComboboxFixture from './test-fixtures/RefreshAndComboboxFixture.svelte';
import {
	AbsentValue,
	CheckboxRow,
	EdgeState,
	LoadingSpinner,
	RefreshButton,
	RightPanel,
	TypedInfoCard,
} from './index.js';

const spanSnippet = (text: string) =>
	createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('LoadingSpinner', () => {
	it('renders decorative by default and status role when labeled', () => {
		const decorative = render(LoadingSpinner);
		const el = decorative.container.querySelector<HTMLElement>('[data-slot="loading-spinner"]')!;
		expect(el.getAttribute('aria-hidden')).toBe('true');
		expect(el.getAttribute('role')).toBeNull();
		expect(el.dataset.active).toBe('true');
		decorative.unmount();

		const labeled = render(LoadingSpinner, {
			props: { label: 'LBL_LOADING', size: 'md', active: false },
		});
		const status = labeled.getByRole('status', { name: 'LBL_LOADING' });
		expect(status.dataset.size).toBe('md');
		expect(status.dataset.active).toBe('false');
		expect(status.getAttribute('aria-busy')).toBeNull();
	});
});

describe('AbsentValue', () => {
	it('mounts no portal while closed, flips above near bottom edge when opened, and closes on Escape', async () => {
		Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
		Object.defineProperty(window, 'innerHeight', { configurable: true, value: 300 });
		const origRect = HTMLElement.prototype.getBoundingClientRect;
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
			if (this.dataset.slot === 'absent-value-note') {
				return {
					left: 0,
					top: 0,
					right: 180,
					bottom: 60,
					width: 180,
					height: 60,
					x: 0,
					y: 0,
					toJSON: () => ({}),
				} as DOMRect;
			}
			if (this.classList.contains('absent-value-trigger')) {
				return {
					left: 160,
					top: 250,
					right: 220,
					bottom: 294,
					width: 60,
					height: 44,
					x: 160,
					y: 250,
					toJSON: () => ({}),
				} as DOMRect;
			}
			return origRect.call(this);
		});

		const view = render(AbsentValue, {
			props: {
				label: 'LBL_NONE',
				explanation: 'LBL_REASON',
				variant: 'compact',
				disclosure: true,
			},
		});
		const trigger = view.getByRole('button', { name: 'LBL_NONE, LBL_REASON' });
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(document.querySelector('[data-slot="absent-value-note"]')).toBeNull();

		await fireEvent.click(trigger);
		const note = document.querySelector<HTMLElement>('[data-slot="absent-value-note"]')!;
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(note).toBeInTheDocument();
		expect(note.textContent?.trim()).toBe('LBL_REASON');
		expect(note.dataset.side).toBe('top');
		expect(Number.parseFloat(note.style.top) + 60).toBeLessThanOrEqual(240);

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(document.querySelector('[data-slot="absent-value-note"]')).toBeNull();
	});

	it('keeps an enclosing Sheet open when pressing an open note', async () => {
		const view = render(AbsentValueInSheetFixture);
		const dialog = await view.findByRole('dialog');
		const trigger = view.getByRole('button', { name: 'LBL_NONE, LBL_REASON' });

		await fireEvent.click(trigger);
		const note = document.querySelector<HTMLElement>('[data-slot="absent-value-note"]')!;
		expect(note).toBeInTheDocument();

		await fireEvent.pointerDown(note, { button: 0, clientX: 20, clientY: 20 });
		await new Promise((resolve) => setTimeout(resolve, 40));
		await fireEvent.click(note);
		expect(view.queryByRole('dialog'), 'pressing the note should not close the enclosing Sheet').toBeInTheDocument();
		expect(document.querySelector('[data-slot="absent-value-note"]')).toBeInTheDocument();
		expect(dialog.contains(note)).toBe(true);
	});

	it.each([true, false])(
		'dismisses only the open note on Escape inside a Sheet (modal=%s), leaving the Sheet open until a second Escape',
		async (modal) => {
			const view = render(AbsentValueInSheetFixture, { props: { modal } });
			await view.findByRole('dialog');
			const trigger = view.getByRole('button', { name: 'LBL_NONE, LBL_REASON' });

			await fireEvent.click(trigger);
			expect(document.querySelector('[data-slot="absent-value-note"]')).toBeInTheDocument();

			trigger.focus();
			await fireEvent.keyDown(trigger, { key: 'Escape' });
			await new Promise((resolve) => setTimeout(resolve, 40));
			expect(document.querySelector('[data-slot="absent-value-note"]')).toBeNull();
			expect(trigger.getAttribute('aria-expanded')).toBe('false');
			expect(view.queryByRole('dialog'), 'Escape should close only the note, not the enclosing Sheet').toBeInTheDocument();
			expect(document.activeElement).toBe(trigger);

			await fireEvent.keyDown(trigger, { key: 'Escape' });
			await waitFor(() => expect(view.queryByRole('dialog')).toBeNull());
		},
	);

	it('renders non-compact variants via StateNotice without formatting absent values as zero', () => {
		const view = render(AbsentValue, {
			props: { label: 'LBL_MISSING', explanation: 'LBL_WHY', variant: 'block', tone: 'warning' },
		});
		const status = view.getByRole('status');
		expect(status.dataset.slot).toBe('absent-value');
		expect(status.textContent).toContain('LBL_MISSING');
		expect(status.textContent).toContain('LBL_WHY');
		expect(status.textContent).not.toContain('0');
	});
});

describe('EdgeState', () => {
	it('renders loading skeleton with aria-busy and LoadingSpinner, avoiding aria-busy while hidden', () => {
		vi.useFakeTimers();
		const delayed = render(EdgeState, {
			props: { kind: 'loading', title: 'LBL_DELAYED', skeletonDelayMs: 250 },
		});
		const pending = delayed.container.querySelector<HTMLElement>('[data-slot="edge-state"]')!;
		expect(pending.getAttribute('aria-hidden')).toBe('true');
		expect(pending.getAttribute('aria-busy')).toBeNull();
		delayed.unmount();

		const view = render(EdgeState, {
			props: { kind: 'loading', title: 'LBL_FETCHING', layout: 'desktop' },
		});
		const region = view.getByRole('status');
		expect(region.getAttribute('aria-busy')).toBe('true');
		expect(region.textContent).toContain('LBL_FETCHING');
		expect(region.querySelector('[data-slot="loading-spinner"]')).not.toBeNull();
		expect(region.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
	});

	it('renders error alert with retry button and expandable details disclosure', async () => {
		const onRetry = vi.fn();
		const view = render(EdgeState, {
			props: {
				kind: 'error',
				title: 'LBL_ERR_TITLE',
				body: 'LBL_ERR_BODY',
				retryLabel: 'LBL_RETRY',
				onRetry,
				detailLabel: 'LBL_DETAILS',
				details: 'LBL_DIAG',
			},
		});
		expect(view.getByRole('alert').textContent).toContain('LBL_ERR_TITLE');
		await fireEvent.click(view.getByRole('button', { name: 'LBL_RETRY' }));
		expect(onRetry).toHaveBeenCalledOnce();

		const detailsTrigger = view.getByRole('button', { name: 'LBL_DETAILS' });
		expect(detailsTrigger.getAttribute('aria-expanded')).toBe('false');
		await fireEvent.click(detailsTrigger);
		expect(detailsTrigger.getAttribute('aria-expanded')).toBe('true');
		expect(view.container.textContent).toContain('LBL_DIAG');
	});

	it('renders offline and partial states with metadata and zero hardcoded copy', () => {
		const offline = render(EdgeState, {
			props: { kind: 'offline', title: 'LBL_OFFLINE', metaText: 'LBL_STAMP' },
		});
		expect(offline.container.textContent).toContain('LBL_OFFLINE');
		expect(offline.container.textContent).toContain('LBL_STAMP');
		offline.unmount();

		const partial = render(EdgeState, {
			props: { kind: 'partial', title: 'LBL_PARTIAL', body: 'LBL_PARTIAL_BODY' },
		});
		expect(partial.getByRole('status').textContent).toContain('LBL_PARTIAL');
	});
});

describe('CheckboxRow', () => {
	it('toggles CheckboxRow state and preserves accessible role', async () => {
		const onCheckedChange = vi.fn();
		const view = render(CheckboxRow, {
			props: { checked: false, label: 'LBL_OPT', meta: '12', onCheckedChange },
		});
		const box = view.getByRole('checkbox');
		expect(box.getAttribute('aria-checked')).toBe('false');
		expect(box.textContent).toContain('LBL_OPT');
		expect(box.textContent).toContain('12');

		await fireEvent.click(box);
		expect(box.getAttribute('aria-checked')).toBe('true');
		expect(onCheckedChange).toHaveBeenCalledWith(true);
	});
});

describe('RefreshButton', () => {
	it('tracks async refresh busy state, spins icon, and announces polite status', async () => {
		let resolveRefresh!: () => void;
		const onRefresh = vi.fn(
			() =>
				new Promise<void>((resolve) => {
					resolveRefresh = resolve;
				}),
		);
		const view = render(RefreshButton, {
			props: {
				labels: { idle: 'LBL_REFRESH', busy: 'LBL_REFRESHING', failed: 'LBL_FAILED' },
				statusMessage: '',
				onRefresh,
			},
		});
		const button = view.getByRole('button', { name: 'LBL_REFRESH' }) as HTMLButtonElement;
		expect(button.getAttribute('aria-busy')).toBeNull();
		expect(button.querySelector('svg')).not.toBeNull();

		await fireEvent.click(button);
		expect(onRefresh).toHaveBeenCalledOnce();
		expect(button.disabled).toBe(true);
		expect(button.getAttribute('aria-busy')).toBe('true');
		expect(button.querySelector('.refresh-icon--spin')).not.toBeNull();

		resolveRefresh();
		await Promise.resolve();
		await Promise.resolve();
		await view.rerender({
			labels: { idle: 'LBL_REFRESH', busy: 'LBL_REFRESHING', failed: 'LBL_FAILED' },
			statusMessage: 'LBL_UPDATED',
			onRefresh,
		});
		expect(button.disabled).toBe(false);
		expect(view.getByRole('status').textContent?.trim()).toBe('LBL_UPDATED');

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(view.getByRole('status').textContent?.trim()).toBe('');
	});

	it('lets a newer Combobox list take the first Escape before an older status bubble', async () => {
		const view = render(RefreshAndComboboxFixture, {
			props: { statusMessage: 'LBL_UPDATED' },
		});
		expect(view.getByRole('status').textContent?.trim()).toBe('LBL_UPDATED');

		const input = view.getByRole('combobox', { name: 'Choose an item' });
		input.focus();
		await fireEvent.keyDown(input, { key: 'ArrowDown' });
		expect(await view.findByRole('listbox', { name: 'Choose an item' })).toBeInTheDocument();
		expect(view.getByRole('status').textContent?.trim()).toBe('LBL_UPDATED');

		await fireEvent.keyDown(input, { key: 'Escape' });
		await waitFor(() => expect(view.queryByRole('listbox')).toBeNull());
		expect(view.getByRole('status').textContent?.trim()).toBe('LBL_UPDATED');

		await fireEvent.keyDown(input, { key: 'Escape' });
		expect(view.getByRole('status').textContent?.trim()).toBe('');
	});

	it('closes a newer status bubble on the first Escape before an older Combobox list', async () => {
		const view = render(RefreshAndComboboxFixture, {
			props: { statusMessage: '' },
		});
		const input = view.getByRole('combobox', { name: 'Choose an item' });
		input.focus();
		await fireEvent.keyDown(input, { key: 'ArrowDown' });
		expect(await view.findByRole('listbox', { name: 'Choose an item' })).toBeInTheDocument();

		await view.rerender({ statusMessage: 'LBL_UPDATED' });
		expect(view.getByRole('status').textContent?.trim()).toBe('LBL_UPDATED');

		await fireEvent.keyDown(input, { key: 'Escape' });
		await new Promise((resolve) => setTimeout(resolve, 40));
		expect(view.getByRole('status').textContent?.trim()).toBe('');
		expect(view.queryByRole('listbox')).toBeInTheDocument();

		await fireEvent.keyDown(input, { key: 'Escape' });
		await waitFor(() => expect(view.queryByRole('listbox')).toBeNull());
	});
});

describe('RightPanel and TypedInfoCard', () => {
	it('renders RightPanel with ScrollArea body, close button, back button, and collapse toggle', async () => {
		const onClose = vi.fn();
		const onBack = vi.fn();
		const view = render(RightPanel, {
			props: {
				title: 'LBL_PANEL_TITLE',
				labels: {
					close: 'LBL_CLOSE',
					collapse: 'LBL_COLLAPSE',
					expand: 'LBL_EXPAND',
					back: 'LBL_BACK',
				},
				collapsible: true,
				canGoBack: true,
				onClose,
				onBack,
				children: spanSnippet('LBL_PANEL_BODY'),
			},
		});
		const aside = view.getByRole('complementary');
		expect(aside.textContent).toContain('LBL_PANEL_TITLE');
		expect(aside.textContent).toContain('LBL_PANEL_BODY');

		await fireEvent.click(view.getByRole('button', { name: 'LBL_BACK' }));
		expect(onBack).toHaveBeenCalledOnce();

		await fireEvent.click(view.getByRole('button', { name: 'LBL_CLOSE' }));
		expect(onClose).toHaveBeenCalledOnce();

		await fireEvent.click(view.getByRole('button', { name: 'LBL_COLLAPSE' }));
		expect(aside.dataset.open).toBe('false');
		expect(view.getByRole('button', { name: 'LBL_EXPAND' })).toBeInTheDocument();
		expect(view.queryByRole('button', { name: 'LBL_CLOSE' })).toBeNull();
	});

	it('renders TypedInfoCard for categorized, plain, and code variants', () => {
		const caveat = render(TypedInfoCard, {
			props: {
				kind: 'caveat',
				label: 'LBL_CAVEAT',
				meta: 'LBL_META',
				children: spanSnippet('LBL_BODY'),
			},
		});
		const root = caveat.container.querySelector<HTMLElement>('[data-slot="typed-info-card"]')!;
		expect(root.dataset.kind).toBe('caveat');
		expect(root.textContent).toContain('LBL_CAVEAT');
		expect(root.textContent).toContain('LBL_META');
		expect(root.textContent).toContain('LBL_BODY');
		caveat.unmount();

		const codeCard = render(TypedInfoCard, {
			props: {
				kind: 'code',
				label: 'LBL_QUERY',
				language: 'SQL',
				code: 'SELECT 1;',
				codeAriaLabel: 'LBL_CODE_REGION',
			},
		});
		const region = codeCard.getByRole('region', { name: 'LBL_CODE_REGION' });
		expect(region.textContent).toContain('SELECT 1;');
	});
});

describe('dashboard subpath exports and consumer neutrality', () => {
	it('exports only dashboard-owned components without cross-barrel duplicates', () => {
		expect(Object.keys(Dashboard).sort()).toEqual([
			'AbsentValue',
			'CheckboxRow',
			'EdgeState',
			'LoadingSpinner',
			'RefreshButton',
			'RightPanel',
			'TypedInfoCard',
		]);
	});

	it('keeps source files free of domain leakage, hex colors, and em/en dashes', () => {
		const dir = dirname(fileURLToPath(import.meta.url));
		const files = readdirSync(dir).filter(
			(file) => (file.endsWith('.svelte') || file.endsWith('.ts')) && !file.endsWith('.test.ts'),
		);
		const forbiddenDomain = /\b(transit|gtfs|stm|oc transpo|sto|bus|buses)\b/i;
		const forbiddenDash = /[—–]/;
		const forbiddenHex = /#[0-9a-f]{3,8}\b/i;

		for (const file of files) {
			const source = readFileSync(join(dir, file), 'utf8');
			expect(source, `${file} contains forbidden domain term`).not.toMatch(forbiddenDomain);
			expect(source, `${file} contains #lib import`).not.toContain('#lib/');
			expect(source, `${file} contains em/en dash`).not.toMatch(forbiddenDash);
			expect(source, `${file} contains hex color`).not.toMatch(forbiddenHex);
		}
	});
});
