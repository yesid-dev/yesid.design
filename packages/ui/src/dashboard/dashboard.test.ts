import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Dashboard from './index.js';
import {
	AbsentValue,
	CheckboxRow,
	EdgeState,
	FreshnessStamp,
	LivePauseSwitch,
	LoadingSpinner,
	MaybeValue,
	RefreshButton,
	ResourceBoundary,
	RightPanel,
	ScrollCue,
	SwitchRow,
	TypedInfoCard,
} from './index.js';

const spanSnippet = (text: string) =>
	createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));
const argSnippet = (prefix: string) =>
	createRawSnippet<[unknown]>((value) => ({
		render: () => `<span>${prefix}:${String(value())}</span>`,
	}));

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

describe('AbsentValue and MaybeValue', () => {
	it('toggles accessible explanation note on compact AbsentValue, flips above near bottom edge, and closes on Escape', async () => {
		Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
		Object.defineProperty(window, 'innerHeight', { configurable: true, value: 300 });
		const view = render(AbsentValue, {
			props: {
				label: 'LBL_NONE',
				explanation: 'LBL_REASON',
				variant: 'compact',
				disclosure: true,
			},
		});
		const trigger = view.getByRole('button', { name: 'LBL_NONE, LBL_REASON' });
		const note = document.querySelector<HTMLElement>('[data-slot="absent-value-note"]')!;
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(note.hidden).toBe(true);

		vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
			left: 160,
			top: 250,
			right: 220,
			bottom: 294,
			width: 60,
			height: 44,
			x: 160,
			y: 250,
			toJSON: () => ({}),
		} as DOMRect);
		vi.spyOn(note, 'getBoundingClientRect').mockReturnValue({
			left: 0,
			top: 0,
			right: 180,
			bottom: 60,
			width: 180,
			height: 60,
			x: 0,
			y: 0,
			toJSON: () => ({}),
		} as DOMRect);

		await fireEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(note.hidden).toBe(false);
		expect(note.textContent?.trim()).toBe('LBL_REASON');
		expect(note.dataset.side).toBe('top');
		expect(Number.parseFloat(note.style.top) + 60).toBeLessThanOrEqual(240);

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(note.hidden).toBe(true);
	});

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

	it('MaybeValue renders numeric zero as present and delegates null/empty/NaN to AbsentValue', () => {
		const zeroView = render(MaybeValue, {
			props: { value: 0, absentLabel: 'LBL_ABSENT' },
		});
		expect(zeroView.container.textContent?.trim()).toBe('0');
		zeroView.unmount();

		const nullView = render(MaybeValue, {
			props: { value: null, absentLabel: 'LBL_ABSENT', absentExplanation: 'LBL_WHY' },
		});
		expect(nullView.container.textContent).toContain('LBL_ABSENT');
		expect(nullView.container.textContent).not.toContain('0');
		nullView.unmount();

		const nanView = render(MaybeValue, {
			props: { value: Number.NaN, absentLabel: 'LBL_NAN' },
		});
		expect(nanView.container.textContent).toContain('LBL_NAN');
	});
});

describe('EdgeState', () => {
	it('renders loading skeleton with aria-busy and LoadingSpinner', () => {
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

describe('ResourceBoundary', () => {
	it('routes loading, error, empty, and ready snippets cleanly', async () => {
		const loading = spanSnippet('STATE_LOADING');
		const empty = spanSnippet('STATE_EMPTY');
		const error = argSnippet('STATE_ERROR');
		const ready = argSnippet('STATE_READY');

		const view = render(ResourceBoundary, {
			props: { status: 'loading', loading, error, empty, ready },
		});
		expect(view.container.textContent?.trim()).toBe('STATE_LOADING');

		await view.rerender({ status: 'error', cause: 'E_TIMEOUT', loading, error, empty, ready });
		expect(view.container.textContent?.trim()).toBe('STATE_ERROR:E_TIMEOUT');

		await view.rerender({ status: 'empty', loading, error, empty, ready });
		expect(view.container.textContent?.trim()).toBe('STATE_EMPTY');

		await view.rerender({ status: 'ready', data: 'PAYLOAD_42', loading, error, empty, ready });
		expect(view.container.textContent?.trim()).toBe('STATE_READY:PAYLOAD_42');
	});
});

describe('FreshnessStamp', () => {
	it('renders Stamp alongside optional detail and trailing snippet', () => {
		const view = render(FreshnessStamp, {
			props: {
				kind: 'record',
				label: 'LBL_SNAPSHOT',
				detail: 'LBL_WINDOW',
				hint: 'LBL_HINT',
				trailing: spanSnippet('LBL_TRAIL'),
			},
		});
		const root = view.container.querySelector<HTMLElement>('[data-slot="freshness-stamp"]')!;
		expect(root.getAttribute('title')).toBe('LBL_HINT');
		expect(root.querySelector('[data-slot="stamp"]')).not.toBeNull();
		expect(root.textContent).toContain('LBL_SNAPSHOT');
		expect(root.textContent).toContain('LBL_WINDOW');
		expect(root.textContent).toContain('LBL_TRAIL');
	});
});

describe('CheckboxRow, SwitchRow, and LivePauseSwitch', () => {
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

	it('builds SwitchRow directly on Switch primitive and toggles checked state', async () => {
		const onCheckedChange = vi.fn();
		const view = render(SwitchRow, {
			props: {
				label: 'LBL_SWITCH',
				stateLabels: { on: 'LBL_ON', off: 'LBL_OFF' },
				description: 'LBL_DESC',
				onCheckedChange,
			},
		});
		const control = view.getByRole('switch', { name: 'LBL_SWITCH' });
		expect(control.dataset.slot).toBe('switch');
		expect(control.getAttribute('aria-checked')).toBe('false');
		expect(control.textContent).toContain('LBL_OFF');
		expect(view.container.textContent).toContain('LBL_DESC');

		await fireEvent.click(control);
		expect(control.getAttribute('aria-checked')).toBe('true');
		expect(control.textContent).toContain('LBL_ON');
		expect(onCheckedChange).toHaveBeenCalledWith(true);
	});

	it('builds LivePauseSwitch directly on Switch and emits polite status announcements', async () => {
		const onPausedChange = vi.fn();
		const view = render(LivePauseSwitch, {
			props: {
				labels: {
					label: 'LBL_PAUSE_TOGGLE',
					paused: 'LBL_PAUSED',
					live: 'LBL_LIVE',
					pausedAnnouncement: 'LBL_ANNOUNCE_PAUSED',
					resumedAnnouncement: 'LBL_ANNOUNCE_RESUMED',
				},
				onPausedChange,
			},
		});
		const control = view.getByRole('switch', { name: 'LBL_PAUSE_TOGGLE' });
		const status = view.getByRole('status');
		expect(control.dataset.slot).toBe('switch');
		expect(control.getAttribute('aria-checked')).toBe('false');
		expect(control.textContent).toContain('LBL_LIVE');
		expect(status.textContent?.trim()).toBe('');

		await fireEvent.click(control);
		expect(control.getAttribute('aria-checked')).toBe('true');
		expect(control.textContent).toContain('LBL_PAUSED');
		expect(status.textContent?.trim()).toBe('LBL_ANNOUNCE_PAUSED');

		await fireEvent.click(control);
		expect(control.getAttribute('aria-checked')).toBe('false');
		expect(status.textContent?.trim()).toBe('LBL_ANNOUNCE_RESUMED');
		expect(onPausedChange.mock.calls).toEqual([[true], [false]]);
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
});

describe('RightPanel, ScrollCue, and TypedInfoCard', () => {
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
	});

	it('renders decorative ScrollCue without visible text', () => {
		const view = render(ScrollCue);
		const cue = view.container.querySelector<HTMLElement>('[data-slot="scroll-cue"]')!;
		expect(cue.getAttribute('aria-hidden')).toBe('true');
		expect(cue.textContent).toBe('');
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
	it('re-exports dashboard layout and filter primitives without ListingBody or Breadcrumb', () => {
		expect(Dashboard.AppFrame).toBeDefined();
		expect(Dashboard.ControlsRail).toBeDefined();
		expect(Dashboard.DashboardGrid).toBeDefined();
		expect(Dashboard.Surface).toBeDefined();
		expect(Dashboard.SurfaceRail).toBeDefined();
		expect(Dashboard.DateRangePicker).toBeDefined();
		expect(Dashboard.NetworkPicker).toBeDefined();
		expect(Dashboard.FilterGroup).toBeDefined();
		expect(Dashboard.FilterSection).toBeDefined();
		expect(Dashboard.FilterSummary).toBeDefined();
		expect(Dashboard.filterCountText).toBeDefined();
		expect(Dashboard.SegmentedChoice).toBeDefined();
		expect(Dashboard.ToggleChip).toBeDefined();
		expect('ListingBody' in Dashboard).toBe(false);
		expect('Breadcrumb' in Dashboard).toBe(false);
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
