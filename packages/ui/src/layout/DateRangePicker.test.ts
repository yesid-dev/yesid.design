import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DateRangePicker, { type DateRangePickerProps } from './DateRangePicker.svelte';

afterEach(cleanup);

const labels: DateRangePickerProps['labels'] = {
	legend: 'Reporting period',
	presets: 'Preset range',
	custom: 'Custom dates',
	start: 'Start date',
	end: 'End date',
	apply: 'Apply dates',
	missing: 'Enter two valid dates.',
	bounds: 'Choose dates within the record.',
	order: 'End date must follow the start date.',
};

const presets: DateRangePickerProps['presets'] = [
	{ id: '7d', label: 'Last 7 days', start: '2026-07-01', end: '2026-07-07' },
	{ id: 'oob', label: 'Out of bounds', start: '2025-01-01', end: '2025-01-07' },
];

describe('DateRangePicker', () => {
	it('composes Input and Select primitives and commits preset and custom date selections', async () => {
		const onValueChange = vi.fn();
		const view = render(DateRangePicker, {
			props: {
				presets,
				value: { start: '2026-07-01', end: '2026-07-07', presetId: '7d' },
				min: '2026-06-01',
				max: '2026-07-31',
				labels,
				onValueChange,
			},
		});

		const select = view.getByLabelText('Preset range') as HTMLSelectElement;
		expect(select.dataset.slot).toBe('select');
		expect((view.getByRole('option', { name: 'Out of bounds' }) as HTMLOptionElement).disabled).toBe(true);

		await fireEvent.change(select, { target: { value: '' } });
		const start = view.getByLabelText('Start date') as HTMLInputElement;
		const end = view.getByLabelText('End date') as HTMLInputElement;
		expect(start.dataset.slot).toBe('input');
		expect(end.dataset.slot).toBe('input');

		await fireEvent.input(start, { target: { value: '2026-07-10' } });
		await fireEvent.input(end, { target: { value: '2026-07-05' } });
		await fireEvent.click(view.getByRole('button', { name: 'Apply dates' }));
		expect(view.getByRole('alert').textContent).toBe(labels.order);
		expect(end.getAttribute('aria-invalid')).toBe('true');
		expect(onValueChange).not.toHaveBeenCalled();

		await fireEvent.input(end, { target: { value: '2026-07-15' } });
		await fireEvent.click(view.getByRole('button', { name: 'Apply dates' }));
		expect(onValueChange).toHaveBeenCalledWith({ start: '2026-07-10', end: '2026-07-15' });
	});
});
