import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ActionBar from './ActionBar.svelte';
import ActionButton from './ActionButton.svelte';
import CopyButton from './CopyButton.svelte';

const textSnippet = (text: string) => createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));
const iconSnippet = () => createRawSnippet(() => ({ render: () => '<svg data-testid="test-icon" width="16" height="16"></svg>' }));

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('ActionBar', () => {
	it('renders a named group with wrap and even-mobile layouts', () => {
		const view = render(ActionBar, {
			props: {
				label: 'Record actions',
				layout: 'even-mobile',
				children: textSnippet('Action'),
			},
		});
		const group = view.getByRole('group', { name: 'Record actions' });
		expect(group.dataset.slot).toBe('action-bar');
		expect(group.dataset.layout).toBe('even-mobile');
		expect(group.classList.contains('action-bar--even-mobile')).toBe(true);
	});
});

describe('ActionButton', () => {
	it('renders a tactile button with leading icon and tone states', async () => {
		const onclick = vi.fn();
		const view = render(ActionButton, {
			props: {
				icon: iconSnippet(),
				tone: 'accent',
				size: 'compact',
				onclick,
				children: textSnippet('Print'),
			},
		});
		const button = view.getByRole('button', { name: 'Print' });
		expect(button.dataset.slot).toBe('action-button');
		expect(button.dataset.tone).toBe('accent');
		expect(button.dataset.size).toBe('compact');
		expect(view.getByTestId('test-icon')).toBeTruthy();

		await fireEvent.click(button);
		expect(onclick).toHaveBeenCalledOnce();
	});

	it('renders an anchor when href is provided and disables cleanly', () => {
		const enabled = render(ActionButton, {
			props: {
				href: '/export.csv',
				download: 'export.csv',
				children: textSnippet('Download'),
			},
		});
		const link = enabled.getByRole('link', { name: 'Download' });
		expect(link.getAttribute('href')).toBe('/export.csv');
		expect(link.getAttribute('download')).toBe('export.csv');
		enabled.unmount();

		const disabled = render(ActionButton, {
			props: {
				href: '/export.csv',
				disabled: true,
				children: textSnippet('Download'),
			},
		});
		const disabledLink = disabled.getByRole('link', { name: 'Download' });
		expect(disabledLink.getAttribute('href')).toBeNull();
		expect(disabledLink.getAttribute('aria-disabled')).toBe('true');
		expect(disabledLink.getAttribute('tabindex')).toBe('-1');
	});
});

describe('CopyButton', () => {
	it('copies to the clipboard, announces politely, shows confirmed state, and auto-resets', async () => {
		vi.useFakeTimers();
		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: { writeText },
		});
		const onCopy = vi.fn();

		const view = render(CopyButton, {
			props: {
				text: 'https://yesid.dev/projects',
				label: 'Copy link',
				copiedLabel: 'Copied',
				announcement: 'Link copied.',
				resetMs: 1500,
				onCopy,
			},
		});

		const wrapper = view.container.querySelector<HTMLElement>('[data-slot="copy-button"]')!;
		const button = view.getByRole('button');
		expect(wrapper.dataset.state).toBe('idle');
		expect(button.dataset.tone).toBe('default');

		await fireEvent.click(button);
		await vi.advanceTimersByTimeAsync(0);

		expect(writeText).toHaveBeenCalledWith('https://yesid.dev/projects');
		expect(onCopy).toHaveBeenCalledWith('copied');
		expect(wrapper.dataset.state).toBe('copied');
		expect(button.dataset.tone).toBe('confirmed');
		expect(view.getByRole('status').textContent?.trim()).toBe('Link copied.');

		await vi.advanceTimersByTimeAsync(1500);
		expect(wrapper.dataset.state).toBe('idle');
		expect(button.dataset.tone).toBe('default');
	});

	it('reveals and selects a labelled fallback field when clipboard access is denied', async () => {
		const writeText = vi.fn().mockRejectedValue(new Error('denied'));
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: { writeText },
		});
		const onCopy = vi.fn();

		const view = render(CopyButton, {
			props: {
				text: 'https://yesid.dev/projects',
				label: 'Copy link',
				copiedLabel: 'Copied',
				failedLabel: 'Copy the link below.',
				fallbackLabel: 'Link to this view',
				onCopy,
			},
		});

		await fireEvent.click(view.getByRole('button'));
		await Promise.resolve();
		await Promise.resolve();

		expect(onCopy).toHaveBeenCalledWith('failed');
		expect(view.getByRole('status').textContent?.trim()).toBe('Copy the link below.');
		const field = view.getByLabelText('Link to this view') as HTMLTextAreaElement;
		expect(field.value).toBe('https://yesid.dev/projects');
		expect(field.readOnly).toBe(true);
	});

	it('ignores stale clipboard completions after unmount or overlapped clicks', async () => {
		vi.useFakeTimers();
		const resolvers: Array<() => void> = [];
		const writeText = vi.fn(() => new Promise<void>((resolve) => { resolvers.push(resolve); }));
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: { writeText },
		});
		const onCopy = vi.fn();

		const view = render(CopyButton, {
			props: {
				text: 'https://yesid.dev/projects',
				label: 'Copy link',
				copiedLabel: 'Copied',
				resetMs: 1000,
				onCopy,
			},
		});
		const button = view.getByRole('button');

		// Start first copy, then click again before first resolves.
		await fireEvent.click(button);
		await vi.advanceTimersByTimeAsync(0);
		await fireEvent.click(button);
		await vi.advanceTimersByTimeAsync(0);
		expect(resolvers).toHaveLength(2);

		// Stale first resolution must be ignored.
		resolvers[0]!();
		await vi.advanceTimersByTimeAsync(0);
		expect(onCopy).not.toHaveBeenCalled();

		// Latest resolution updates state once.
		resolvers[1]!();
		await vi.advanceTimersByTimeAsync(0);
		expect(onCopy).toHaveBeenCalledTimes(1);
		expect(onCopy).toHaveBeenCalledWith('copied');

		// Start a third copy and unmount before it resolves.
		await fireEvent.click(button);
		await vi.advanceTimersByTimeAsync(0);
		expect(resolvers).toHaveLength(3);
		view.unmount();
		resolvers[2]!();
		await vi.advanceTimersByTimeAsync(2000);
		expect(onCopy).toHaveBeenCalledTimes(1);
	});
});
