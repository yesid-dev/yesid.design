import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Reporting from './index.js';
import {
	AboutFigures,
	CiteBlock,
	FactList,
	FactRow,
	MethodCard,
	ReportActionGroup,
	ReportCard,
	ReportPatience,
	ReportPending,
	ReportSkeleton,
	splitCitationParts,
} from './index.js';
import AnswerLead from '../brand/AnswerLead.svelte';

const spanSnippet = (text: string) =>
	createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('FactList and FactRow', () => {
	it('renders key-value rows with detail, emphasis, busy state, and note', () => {
		const row = render(FactRow, {
			props: {
				label: 'LBL_KEY',
				labelDetail: 'LBL_SUBKEY',
				detail: 'LBL_DETAIL',
				emphasis: true,
				busy: true,
				note: spanSnippet('LBL_NOTE'),
				children: spanSnippet('94.2%'),
			},
		});
		const rowEl = row.container.querySelector<HTMLElement>('[data-slot="fact-row"]')!;
		expect(rowEl.textContent).toContain('LBL_KEY');
		expect(rowEl.textContent).toContain('LBL_SUBKEY');
		expect(rowEl.textContent).toContain('94.2%');
		expect(rowEl.textContent).toContain('LBL_DETAIL');
		expect(rowEl.textContent).toContain('LBL_NOTE');
		expect(rowEl.querySelector('dd[aria-busy="true"]')).not.toBeNull();
		row.unmount();

		const list = render(FactList, {
			props: { leading: false, children: spanSnippet('ROW_CONTENT') },
		});
		const dl = list.container.querySelector<HTMLElement>('[data-slot="fact-list"]')!;
		expect(dl.tagName).toBe('DL');
		expect(dl.textContent).toContain('ROW_CONTENT');
	});
});

describe('CiteBlock', () => {
	it('splits citation URLs for clean wrapping and copies via CopyButton', async () => {
		const parts = splitCitationParts('Author (2026). https://example.org/report?id=1&v=2');
		expect(parts).toEqual([
			{ text: 'Author (2026). ', address: false },
			{ text: 'https://example.org/report?id=1&v=2', address: true },
		]);

		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: { writeText },
		});
		const onCopy = vi.fn();

		const view = render(CiteBlock, {
			props: {
				text: 'Report 2026 https://example.org/a/b',
				copyLabel: 'LBL_COPY',
				copiedLabel: 'LBL_COPIED',
				announcement: 'LBL_COPIED_STATUS',
				onCopy,
			},
		});
		const citeText = view.container.querySelector<HTMLElement>('[data-slot="cite-text"]')!;
		expect(citeText.querySelectorAll('wbr').length).toBeGreaterThan(0);

		await fireEvent.click(view.getByRole('button'));
		await Promise.resolve();
		await Promise.resolve();
		expect(writeText).toHaveBeenCalledWith('Report 2026 https://example.org/a/b');
		expect(onCopy).toHaveBeenCalledWith('copied');
		expect(view.getByRole('status').textContent?.trim()).toBe('LBL_COPIED_STATUS');
	});
});

describe('MethodCard', () => {
	it('toggles main disclosure and nested notes disclosure with ChevronToggle', async () => {
		const onOpenChange = vi.fn();
		const view = render(MethodCard, {
			props: {
				id: 'metric-a',
				title: 'LBL_METHOD_TITLE',
				summary: 'LBL_METHOD_SUMMARY',
				permalinkLabel: 'LBL_LINK_PREFIX',
				showSeparator: true,
				fields: [{ label: 'LBL_FIELD_LABEL', value: 'LBL_FIELD_VAL' }],
				notesTitle: 'LBL_NOTES_TITLE',
				notes: [{ label: 'LBL_NOTE_KEY', text: 'LBL_NOTE_TEXT' }],
				onOpenChange,
				children: spanSnippet('LBL_PROSE'),
			},
		});

		const trigger = view.getByRole('button', { name: 'LBL_METHOD_TITLE' });
		expect(trigger.getAttribute('aria-expanded')).toBe('false');

		await fireEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(view.container.textContent).toContain('LBL_PROSE');
		expect(view.container.textContent).toContain('LBL_FIELD_LABEL');
		expect(view.container.textContent).toContain('LBL_FIELD_VAL');

		const notesTrigger = view.getByRole('button', { name: 'LBL_NOTES_TITLE' });
		expect(notesTrigger.getAttribute('aria-expanded')).toBe('false');
		await fireEvent.click(notesTrigger);
		expect(notesTrigger.getAttribute('aria-expanded')).toBe('true');
		expect(view.container.textContent).toContain('LBL_NOTE_TEXT');
	});
});

describe('AnswerLead evidence and custom statement', () => {
	it('renders headline, KPI value, stamp, comparison, evidence, and actions', () => {
		const view = render(AnswerLead, {
			props: {
				value: '87.4%',
				sentence: 'LBL_HEADLINE',
				stamp: spanSnippet('LBL_STAMP'),
				comparison: 'LBL_DELTA',
				evidence: { sample: 'LBL_SAMPLE', coverage: 'LBL_COVERAGE', note: 'LBL_NOTE' },
				actions: spanSnippet('LBL_ACTIONS'),
			},
		});
		const root = view.container.querySelector<HTMLElement>('[data-slot="answer-lead"]')!;
		expect(root.textContent).toContain('87.4%');
		expect(root.textContent).toContain('LBL_HEADLINE');
		expect(root.textContent).toContain('LBL_STAMP');
		expect(root.textContent).toContain('LBL_DELTA');
		expect(root.textContent).toContain('LBL_SAMPLE');
		expect(root.textContent).toContain('LBL_COVERAGE');
		expect(root.textContent).toContain('LBL_NOTE');
		expect(root.textContent).toContain('LBL_ACTIONS');
	});

	it('renders custom statement snippet when supplied', () => {
		const view = render(AnswerLead, {
			props: {
				value: null,
				sentence: 'LBL_UNUSED',
				statement: spanSnippet('LBL_CUSTOM_STATEMENT'),
			},
		});
		expect(view.container.textContent).toContain('LBL_CUSTOM_STATEMENT');
		expect(view.container.textContent).not.toContain('LBL_UNUSED');
	});
});

describe('ReportCard', () => {
	it('supports expandable collapsible toggle, loadingPreset skeleton, and footer slots', async () => {
		const onOpenChange = vi.fn();
		const view = render(ReportCard, {
			props: {
				title: 'LBL_CARD_TITLE',
				expandable: true,
				open: false,
				onOpenChange,
				stampPending: true,
				loadingPreset: 'facts',
				evidence: spanSnippet('LBL_FOOT_EVIDENCE'),
				children: spanSnippet('LBL_CARD_BODY'),
			},
		});
		const trigger = view.getByRole('button', { name: 'LBL_CARD_TITLE' });
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		expect(view.container.querySelector('[data-slot="skeleton"]')).not.toBeNull();

		await fireEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(view.container.textContent).toContain('LBL_CARD_BODY');
		expect(view.container.textContent).toContain('LBL_FOOT_EVIDENCE');
	});

	it('supports disclosure mode', async () => {
		const view = render(ReportCard, {
			props: {
				title: 'LBL_DISCLOSURE',
				disclosure: { id: 'sec-1', description: 'LBL_DESC', initiallyOpen: false },
				children: spanSnippet('LBL_INNER'),
			},
		});
		const trigger = view.getByRole('button');
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
		await fireEvent.click(trigger);
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(view.container.textContent).toContain('LBL_INNER');
	});
});

describe('ReportActionGroup', () => {
	it('renders Copy link, Download sheet, Cite sheet, and Print button with caller-owned labels', async () => {
		const onPrint = vi.fn();
		const view = render(ReportActionGroup, {
			props: {
				href: 'https://example.org/r/1',
				labels: {
					group: 'LBL_GROUP',
					close: 'LBL_CLOSE',
					copyLink: 'LBL_COPY_LINK',
					copied: 'LBL_COPIED',
					download: 'LBL_DOWNLOAD',
					downloadSheetTitle: 'LBL_DL_SHEET',
					columnsToggle: 'LBL_COLS',
					cite: 'LBL_CITE',
					citeSheetTitle: 'LBL_CITE_SHEET',
					citeFiguresTitle: 'LBL_CITE_FIGS',
					print: 'LBL_PRINT',
				},
				files: [
					{
						href: '/export.csv',
						label: 'LBL_CSV_FILE',
						size: '42 KB',
						columns: ['col_a', 'col_b'],
					},
				],
				citation: spanSnippet('LBL_CITATION_BODY'),
				figures: spanSnippet('LBL_FIG_CITATION'),
				onPrint,
				printNote: 'LBL_PRINT_NOTE',
			},
		});

		const group = view.getByRole('group', { name: 'LBL_GROUP' });
		expect(group).toBeInTheDocument();

		const printButton = view.getByRole('button', { name: 'LBL_PRINT' });
		await fireEvent.click(printButton);
		expect(onPrint).toHaveBeenCalledOnce();
		expect(printButton.getAttribute('aria-describedby')).toBeTruthy();

		await fireEvent.click(view.getByRole('button', { name: 'LBL_DOWNLOAD' }));
		expect(document.body.textContent).toContain('LBL_DL_SHEET');
		expect(document.body.textContent).toContain('LBL_CSV_FILE');
		expect(document.body.textContent).toContain('42 KB');

		await fireEvent.click(view.getByRole('button', { name: 'LBL_CLOSE' }));
		await fireEvent.click(view.getByRole('button', { name: 'LBL_CITE' }));
		expect(document.body.textContent).toContain('LBL_CITE_SHEET');
		expect(document.body.textContent).toContain('LBL_CITATION_BODY');
		expect(document.body.textContent).toContain('LBL_CITE_FIGS');
		expect(document.body.textContent).toContain('LBL_FIG_CITATION');
	});
});

describe('ReportPending and ReportPatience', () => {
	it('escalates ReportPending copy after slowAfterMs', async () => {
		vi.useFakeTimers();
		const view = render(ReportPending, {
			props: {
				preset: 'chart',
				slowAfterMs: 1000,
				labels: {
					loading: 'LBL_LOADING_NOW',
					stillLoading: 'LBL_STILL_WAITING',
				},
			},
		});
		const root = view.container.querySelector<HTMLElement>('[data-slot="report-pending"]')!;
		expect(root.getAttribute('aria-busy')).toBe('true');
		expect(root.dataset.pendingStage).toBe('loading');
		expect(view.getByRole('status').textContent).toContain('LBL_LOADING_NOW');

		await vi.advanceTimersByTimeAsync(1000);
		expect(root.dataset.pendingStage).toBe('slow');
		expect(view.getByRole('status').textContent).toContain('LBL_STILL_WAITING');
	});

	it('escalates ReportPatience to visible notice and invokes retry handler on failure', async () => {
		vi.useFakeTimers();
		const onRetry = vi.fn();
		const view = render(ReportPatience, {
			props: {
				loading: true,
				slowAfterMs: 500,
				showPatienceNotice: true,
				failed: false,
				onRetry,
				labels: {
					loading: 'LBL_P_LOADING',
					slow: 'LBL_P_SLOW',
					retryTitle: 'LBL_P_RETRY_TITLE',
					retryAction: 'LBL_P_RETRY_BTN',
				},
			},
		});
		const root = view.container.querySelector<HTMLElement>('[data-slot="report-patience"]')!;
		expect(root.dataset.stage).toBe('loading');
		expect(root.querySelector('[data-slot="report-patience-notice"]')).toBeNull();

		await vi.advanceTimersByTimeAsync(500);
		expect(root.dataset.stage).toBe('slow');
		const notice = root.querySelector<HTMLElement>('[data-slot="report-patience-notice"]')!;
		expect(notice).not.toBeNull();
		expect(notice.textContent).toContain('LBL_P_SLOW');
		expect(notice.querySelector('[data-slot="loading-spinner"]')).not.toBeNull();

		await view.rerender({
			loading: false,
			failed: true,
			onRetry,
			labels: {
				loading: 'LBL_P_LOADING',
				slow: 'LBL_P_SLOW',
				done: 'LBL_P_DONE',
				retryTitle: 'LBL_P_RETRY_TITLE',
				retryAction: 'LBL_P_RETRY_BTN',
			},
		});
		expect(root.dataset.stage).toBe('idle');
		const live = root.querySelector<HTMLElement>('[data-slot="report-patience-live"]')!;
		expect(live).not.toBeNull();
		expect(live.textContent).not.toContain('LBL_P_DONE');
		expect(root.textContent).toContain('LBL_P_RETRY_TITLE');
		await fireEvent.click(view.getByRole('button', { name: 'LBL_P_RETRY_BTN' }));
		expect(onRetry).toHaveBeenCalledOnce();
	});

	it('announces done only after slow success and resets cleanly on a subsequent fast load', async () => {
		vi.useFakeTimers();
		const labels = {
			loading: 'LBL_P_LOADING',
			slow: 'LBL_P_SLOW',
			done: 'LBL_P_DONE',
			retryTitle: 'LBL_P_RETRY_TITLE',
			retryAction: 'LBL_P_RETRY_BTN',
		};
		const view = render(ReportPatience, {
			props: { loading: true, slowAfterMs: 300, failed: false, labels },
		});
		const root = view.container.querySelector<HTMLElement>('[data-slot="report-patience"]')!;
		const live = root.querySelector<HTMLElement>('[data-slot="report-patience-live"]')!;
		expect(live).not.toBeNull();

		await vi.advanceTimersByTimeAsync(300);
		expect(root.dataset.stage).toBe('slow');
		await view.rerender({ loading: false, slowAfterMs: 300, failed: false, labels });
		expect(root.dataset.stage).toBe('done');
		expect(live.textContent).toContain('LBL_P_DONE');

		// Next fast load completes before slowAfterMs: must return to idle, not done.
		await view.rerender({ loading: true, slowAfterMs: 300, failed: false, labels });
		expect(root.dataset.stage).toBe('loading');
		await view.rerender({ loading: false, slowAfterMs: 300, failed: false, labels });
		expect(root.dataset.stage).toBe('idle');
	});
});

describe('ReportSkeleton and AboutFigures', () => {
	it.each(['kpi', 'chart', 'table', 'answer', 'facts', 'list'] as const)(
		'renders ReportSkeleton preset %s inside Card with aria-busy',
		(preset) => {
			const view = render(ReportSkeleton, {
				props: { preset, label: `LBL_SKEL_${preset}` },
			});
			expect(view.container.querySelector('[data-slot="card"]')).not.toBeNull();
			const status = view.getByRole('status', { name: `LBL_SKEL_${preset}` });
			expect(status.getAttribute('aria-busy')).toBe('true');
			expect(status.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
		},
	);

	it('renders AboutFigures fields, omits empty entries, and supports waitingLines skeletons', () => {
		const view = render(AboutFigures, {
			props: {
				title: 'LBL_ABOUT',
				layout: 'rail',
				fields: [
					{ key: 'period', label: 'LBL_PERIOD', text: 'LBL_JAN_MAR' },
					{ key: 'empty', label: 'LBL_OMITTED', text: null },
					{ key: 'pending', label: 'LBL_PENDING', text: null, waitingLines: 2 },
					{
						key: 'source',
						label: 'LBL_SOURCE',
						text: 'LBL_OPEN',
						link: { href: '/method', label: 'LBL_METHOD_LINK' },
					},
				],
			},
		});
		const root = view.container.querySelector<HTMLElement>('[data-slot="about-figures"]')!;
		expect(root.dataset.layout).toBe('rail');
		expect(root.textContent).toContain('LBL_ABOUT');
		expect(root.textContent).toContain('LBL_PERIOD');
		expect(root.textContent).toContain('LBL_JAN_MAR');
		expect(root.textContent).not.toContain('LBL_OMITTED');
		expect(root.querySelector('[data-key="pending"] dd[aria-busy="true"]')).not.toBeNull();
		const link = view.getByRole('link', { name: 'LBL_METHOD_LINK' });
		expect(link.getAttribute('href')).toBe('/method');
	});
});

describe('reporting subpath exports and consumer neutrality', () => {
	it('exports only reporting-owned modules without cross-barrel duplicates', () => {
		expect(Object.keys(Reporting).sort()).toEqual([
			'AboutFigures',
			'CiteBlock',
			'FactList',
			'FactRow',
			'MethodCard',
			'ReportActionGroup',
			'ReportCard',
			'ReportPatience',
			'ReportPending',
			'ReportSkeleton',
			'splitCitationParts',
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
