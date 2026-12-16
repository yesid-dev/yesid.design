/**
 * Shared animation-frame ticker fan-out.
 *
 * Runs one native `requestAnimationFrame` loop while at least one subscriber is
 * active, replaces duplicate IDs cleanly, and stops the loop when the last
 * subscriber leaves so nothing runs while idle.
 */

export type TickerCallback = (time: number, deltaTime: number) => void;

interface TickerRegistration {
	callback: TickerCallback;
}

/** Frame gaps longer than this (a hidden tab, a long task) count as one smooth frame, as GSAP's default lag smoothing does. */
const LAG_THRESHOLD_MS = 500;
const LAG_FRAME_MS = 33;

const subscribers = new Map<string, TickerRegistration>();
let frame = 0;
/** The ticker clock in ms: the sum of every delta it has reported, so it never jumps over idle time. */
let elapsed = 0;
let lastTimestamp: number | null = null;

function tick(timestamp: number): void {
	const raw = lastTimestamp === null ? 0 : timestamp - lastTimestamp;
	const deltaTime = raw > LAG_THRESHOLD_MS ? LAG_FRAME_MS : Math.max(0, raw);
	lastTimestamp = timestamp;
	elapsed += deltaTime;
	frame = requestAnimationFrame(tick);
	const time = elapsed / 1000;
	subscribers.forEach(({ callback }) => callback(time, deltaTime));
}

function ensureTickerSubscription(): void {
	if (frame) return;
	lastTimestamp = null;
	frame = requestAnimationFrame(tick);
}

function releaseTickerIfIdle(): void {
	if (subscribers.size > 0 || !frame) return;
	cancelAnimationFrame(frame);
	frame = 0;
}

/**
 * Subscribe a callback to every frame tick.
 *
 * @param id Unique identifier. Reusing an ID replaces its previous callback.
 * @param callback Receives the ticker's elapsed `time` in seconds and `deltaTime`
 * in milliseconds since the previous frame (0 on the first frame after the loop
 * starts; gaps over 500ms count as 33ms).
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
