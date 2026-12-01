/**
 * Shared GSAP ticker fan-out.
 *
 * Maintains a single GSAP ticker subscription while at least one subscriber is
 * active, replaces duplicate IDs cleanly, and detaches from `gsap.ticker` when
 * the last subscriber leaves so the 60fps loop sleeps when idle.
 */

import { gsap } from 'gsap';

export type TickerCallback = (time: number, deltaTime: number) => void;

interface TickerRegistration {
	callback: TickerCallback;
}

const subscribers = new Map<string, TickerRegistration>();
let internalSubscription: TickerCallback | null = null;

function ensureTickerSubscription(): void {
	if (internalSubscription) return;
	internalSubscription = (time: number, deltaTime: number) => {
		subscribers.forEach(({ callback }) => callback(time, deltaTime));
	};
	gsap.ticker.add(internalSubscription);
}

function releaseTickerIfIdle(): void {
	if (subscribers.size > 0 || !internalSubscription) return;
	gsap.ticker.remove(internalSubscription);
	internalSubscription = null;
}

/**
 * Subscribe a callback to every frame tick.
 *
 * @param id Unique identifier. Reusing an ID replaces its previous callback.
 * @param callback Receives elapsed `time` in seconds and `deltaTime` in
 * milliseconds, matching the first two arguments of `gsap.ticker.add`.
 * @returns A disposer that removes this registration while it remains current for the ID.
 */
export function subscribe(id: string, callback: TickerCallback): () => void {
	ensureTickerSubscription();
	const registration = { callback };
	subscribers.set(id, registration);
	return () => {
		if (subscribers.get(id) === registration) {
			subscribers.delete(id);
			releaseTickerIfIdle();
		}
	};
}

/** Remove a subscribed callback by ID. Unknown IDs are a no-op. */
export function unsubscribe(id: string): void {
	if (subscribers.delete(id)) {
		releaseTickerIfIdle();
	}
}
