import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/svelte';
import { fakeRouter, linkNavigation as link } from './test-fixtures/fake-router.js';
import { mountLifecycle } from './test-fixtures/mount-lifecycle.js';

afterEach(() => { cleanup(); document.body.replaceChildren(); });

function setup() {
	const hooks = fakeRouter();
	const { lifecycle } = mountLifecycle(hooks.router);
	const language = document.createElement('a');
	language.href = '/fr';
	language.setAttribute('data-sveltekit-reset', 'false');
	document.body.append(language);
	const state = { open: true, active: false };
	lifecycle.attachMenu({
		get open() { return state.open; },
		get active() { return state.active; },
		close() { state.open = false; },
		languageLink: () => language,
	});
	return { hooks, lifecycle, language, state };
}

describe('three-hook router adapter', () => {
	it('mounts with the three-hook adapter and keeps a direct language switch with matching event identity', async () => {
		const { hooks, language, state } = setup();
		const event = await hooks.click(language);
		hooks.before(event);
		expect(hooks.on(event)).toBeUndefined();
		const focus = vi.spyOn(language, 'focus');
		language.href = '/en';
		await hooks.after(event);
		expect(state.open).toBe(true);
		expect(focus).toHaveBeenCalledOnce();
	});

	it('closes on an eventless locale redirect and drops the claim before the next commit', async () => {
		const { hooks, language, state } = setup();
		const event = await hooks.click(language);
		hooks.before(event);
		const focus = vi.spyOn(language, 'focus');
		const redirected = link('/locale-redirect');
		const reset = await hooks.on(redirected);
		reset?.();
		await hooks.after(redirected);
		expect(state.open).toBe(false);
		expect(focus).not.toHaveBeenCalled();
		state.open = true;
		hooks.on(link('/unrelated'));
		await hooks.after(link('/unrelated'));
		expect(state.open).toBe(false);
		expect(focus).not.toHaveBeenCalled();
	});

	it('resets page focus after a direct state-preserving switch with a closed menu', async () => {
		const { hooks, language, state } = setup();
		state.open = false;
		const event = await hooks.click(language);
		hooks.before(event);
		const reset = await hooks.on(event);
		expect(reset).toBeTypeOf('function');
		reset?.();
		expect(document.activeElement).toBe(document.body);
	});

	it('resets page focus for an eventless redirect when preserveState skipped the router reset', async () => {
		const { hooks, language, state } = setup();
		state.open = false;
		hooks.before(await hooks.click(language));
		const reset = await hooks.on(link('/locale-redirect'));
		expect(reset).toBeTypeOf('function');
		reset?.();
		expect(document.activeElement).toBe(document.body);
	});

	it('leaves focus to the router for a programmatic goto, which carries no event', async () => {
		const { hooks, state } = setup();
		state.open = false;
		// A control that changes the URL with goto(url, { reset: false }), such as a segmented choice.
		const control = document.createElement('button');
		document.body.append(control);
		control.focus();
		const programmatic = { ...link('/map?layer=waits'), type: 'goto' };
		hooks.before(programmatic);
		expect(await hooks.on(programmatic)).toBeUndefined();
		await hooks.after(programmatic);
		expect(document.activeElement).toBe(control);
	});

	it('does not refocus across an eventless after hook', async () => {
		const { hooks, language, state } = setup();
		const event = await hooks.click(language);
		hooks.before(event);
		hooks.on(event);
		const focus = vi.spyOn(language, 'focus');
		await hooks.after(link('/fr'));
		expect(state.open).toBe(false);
		expect(focus).not.toHaveBeenCalled();
	});

	it('closes an ordinary navigation and releases its animation hold', async () => {
		const { hooks, lifecycle, state } = setup();
		state.active = true;
		const event = link('/ordinary');
		hooks.before(event);
		const held = hooks.on(event);
		expect(state.open).toBe(false);
		expect(lifecycle.pending).toBe(true);
		state.active = false;
		lifecycle.menuClosed();
		await held;
		expect(lifecycle.pending).toBe(false);
	});

	it.each(['ordinary', 'locale'])('a superseding %s redirect cannot inherit the original locale claim', async (destination) => {
		const { hooks, language, state } = setup();
		hooks.before(await hooks.click(language));
		// Only the first navigation receives beforeNavigate. The redirect loses the second click event.
		const second = document.createElement('a');
		second.href = destination === 'locale' ? '/fr' : '/ordinary';
		document.body.append(second);
		await hooks.click(second);
		const focus = vi.spyOn(language, 'focus');
		const redirect = link('/redirected');
		hooks.on(redirect);
		await hooks.after(redirect);
		expect(state.open).toBe(false);
		expect(focus).not.toHaveBeenCalled();
	});
});
