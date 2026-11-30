import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Field, Input, SearchInput, Select, Textarea } from './index.js';

afterEach(cleanup);

describe('@yesid/ui/input', () => {
	it('renders Input with clearable control and invalid state', async () => {
		const onClear = vi.fn();
		const view = render(Input, {
			props: {
				value: 'hello',
				'aria-label': 'Email address',
				clearable: true,
				clearLabel: 'Clear email',
				invalid: true,
				onClear,
			},
		});

		const input = screen.getByLabelText('Email address') as HTMLInputElement;
		expect(input.getAttribute('aria-invalid')).toBe('true');
		expect(input.value).toBe('hello');

		const clearBtn = screen.getByRole('button', { name: 'Clear email' });
		await fireEvent.click(clearBtn);
		expect(onClear).toHaveBeenCalledTimes(1);
		expect(input.value).toBe('');
		expect(view.queryByRole('button', { name: 'Clear email' })).toBeNull();
	});

	it('renders Textarea with invalid state and data-slot', () => {
		render(Textarea, {
			props: {
				value: 'Notes',
				'aria-label': 'Message',
				invalid: true,
			},
		});
		const ta = screen.getByLabelText('Message');
		expect(ta.getAttribute('data-slot')).toBe('textarea');
		expect(ta.getAttribute('aria-invalid')).toBe('true');
	});

	it('renders Select with options and stroked chevron indicator', async () => {
		const { container } = render(Select, {
			props: {
				'aria-label': 'Sort order',
				value: 'recent',
				options: [
					{ value: 'recent', label: 'Most recent' },
					{ value: 'name', label: 'Alphabetical' },
				],
			},
		});

		const select = screen.getByLabelText('Sort order') as HTMLSelectElement;
		expect(select.value).toBe('recent');
		expect(select.options).toHaveLength(2);
		expect(container.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
	});

	it('renders Field with description and error alert wired through context', () => {
		const children = createRawSnippet<[ { id: string; describedBy: string | undefined; invalid: boolean } ]>(
			(ctx) => ({
				render: () => {
					const { id, describedBy, invalid } = ctx();
					return `<input id="${id}" aria-describedby="${describedBy ?? ''}" aria-invalid="${invalid}" />`;
				},
			}),
		);

		render(Field, {
			props: {
				label: 'Project name',
				description: 'Use lowercase letters and hyphens.',
				error: 'Project name is required.',
				required: true,
				children,
			},
		});

		const input = screen.getByLabelText(/Project name/);
		const alert = screen.getByRole('alert');
		expect(alert.textContent).toBe('Project name is required.');
		expect(input.getAttribute('aria-describedby')).toContain(alert.id);
	});

	it('renders SearchInput clear button when clearable and non-empty', async () => {
		const onClear = vi.fn();
		render(SearchInput, {
			props: {
				label: 'Search items',
				placeholder: 'Filter...',
				value: 'metric',
				clearable: true,
				clearLabel: 'Clear search',
				onClear,
			},
		});
		const clearBtn = screen.getByRole('button', { name: 'Clear search' });
		await fireEvent.click(clearBtn);
		expect(onClear).toHaveBeenCalledTimes(1);
	});

	it('suppresses the clear button when Input is readonly', () => {
		render(Input, {
			props: {
				value: 'locked',
				'aria-label': 'Locked ID',
				clearable: true,
				clearLabel: 'Clear ID',
				readonly: true,
			},
		});
		expect(screen.queryByRole('button', { name: 'Clear ID' })).toBeNull();
	});
});
