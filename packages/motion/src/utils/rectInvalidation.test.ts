import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRectCache } from './rectInvalidation.js';

const element = () => {
	const node = document.createElement('div');
	vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 10, 10));
	return node;
};

afterEach(() => vi.restoreAllMocks());

describe('createRectCache', () => {
	it('measures once until a scroll in any scroller or a resize drops every cached rect', () => {
		const [first, second] = [element(), element()];
		const [a, b] = [createRectCache(first), createRectCache(second)];
		a.get();
		a.get();
		b.get();
		expect(first.getBoundingClientRect).toHaveBeenCalledTimes(1);

		const inner = document.createElement('div');
		document.body.append(inner);
		inner.dispatchEvent(new Event('scroll'));
		a.get();
		b.get();
		expect(first.getBoundingClientRect).toHaveBeenCalledTimes(2);
		expect(second.getBoundingClientRect).toHaveBeenCalledTimes(2);

		window.dispatchEvent(new Event('resize'));
		a.get();
		expect(first.getBoundingClientRect).toHaveBeenCalledTimes(3);
		a.clear();
		b.clear();
		inner.remove();
	});

	it('shares one scroll and one resize listener, attached only while a rect is cached', () => {
		const add = vi.spyOn(window, 'addEventListener');
		const remove = vi.spyOn(window, 'removeEventListener');
		const [a, b] = [createRectCache(element()), createRectCache(element())];
		expect(add).not.toHaveBeenCalled();

		a.get();
		b.get();
		expect(add.mock.calls.map(([type]) => type)).toEqual(['scroll', 'resize']);

		a.clear();
		expect(remove).not.toHaveBeenCalled();
		b.clear();
		expect(remove.mock.calls.map(([type]) => type)).toEqual(['scroll', 'resize']);

		a.get();
		window.dispatchEvent(new Event('scroll'));
		expect(remove).toHaveBeenCalledTimes(4);
	});
});
