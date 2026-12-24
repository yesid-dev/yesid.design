import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, expect, it } from 'vitest';
import CollapsibleChildFixture from './test-fixtures/CollapsibleChildFixture.svelte';
import CollapsibleFixture from './test-fixtures/CollapsibleFixture.svelte';

afterEach(() => cleanup());

it('points the trigger at its forced-mount content and toggles it', async () => {
	render(CollapsibleFixture);
	const trigger = screen.getByRole('button', { name: 'Details' });
	const content = document.getElementById(trigger.getAttribute('aria-controls') ?? '');
	expect(content?.textContent).toContain('Body');
	expect(trigger.getAttribute('aria-expanded')).toBe('false');
	await fireEvent.click(trigger);
	expect(trigger.getAttribute('aria-expanded')).toBe('true');
});

it('leaves the data-slot of a child component alone', () => {
	const own = render(CollapsibleFixture);
	expect(screen.getByRole('button').dataset.slot).toBe('collapsible-trigger');
	own.unmount();
	render(CollapsibleChildFixture);
	const trigger = screen.getByRole('button', { name: 'Details' });
	expect(trigger.dataset.slot).toBe('button');
	expect(trigger.hasAttribute('data-collapsible-trigger')).toBe(true);
});
