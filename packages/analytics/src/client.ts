import { init, track, type PlausibleRequestPayload } from '@plausible-analytics/tracker';
import type { AnalyticsPreset, AnalyticsPropValues, AnalyticsProps } from './config';

const ACQUISITION_KEYS = [
	'utm_source',
	'utm_medium',
	'utm_campaign',
	'utm_content',
	'utm_term',
	'ref',
	'source',
] as const;

const SAFE_ACQUISITION_VALUE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

function isSafeAcquisitionValue(value: string): boolean {
	return SAFE_ACQUISITION_VALUE.test(value) && value.replace(/\D/g, '').length < 7;
}

export function sanitizeAnalyticsUrl(url: URL): string {
	const sanitized = new URL(url.pathname, url.origin);

	for (const key of ACQUISITION_KEYS) {
		for (const value of url.searchParams.getAll(key)) {
			if (isSafeAcquisitionValue(value)) sanitized.searchParams.append(key, value);
		}
	}

	return sanitized.toString();
}

function sanitizeAnalyticsReferrer(value: string): string | undefined {
	if (value === '') return undefined;
	try {
		const referrer = new URL(value);
		if (referrer.protocol !== 'http:' && referrer.protocol !== 'https:') {
			return undefined;
		}
		return `${referrer.origin}/`;
	} catch {
		return undefined;
	}
}

/** Keeps only allowed keys whose value is one of that key's allowed values. */
function allowAnalyticsProps(
	allowed: AnalyticsProps,
	props: Readonly<Record<string, unknown>> | undefined,
): Record<string, string> | undefined {
	const kept = Object.entries(props ?? {}).filter(
		([key, value]) =>
			typeof value === 'string' &&
			Object.hasOwn(allowed, key) &&
			allowed[key]?.includes(value) === true,
	);
	return kept.length > 0 ? (Object.fromEntries(kept) as Record<string, string>) : undefined;
}

/** A root-relative path: one leading slash, no query, hash, backslash or whitespace. */
const ROOT_PATH = /^\/(?!\/)[^?#\\\s]*$/;

function isRootPath(value: unknown): value is string {
	return typeof value === 'string' && ROOT_PATH.test(value);
}

function reduceAnalyticsUrl(raw: string, reducePath: ((pathname: string) => string) | undefined) {
	const url = new URL(raw);
	if (reducePath) {
		const path = reducePath(url.pathname);
		if (!isRootPath(path)) throw new TypeError('reducePath must return a root-relative path');
		url.pathname = path;
	}
	return sanitizeAnalyticsUrl(url);
}

/** One plain host. A rollup such as "a.example,b.example" would count the visit under each site. */
const SINGLE_SITE = /^[a-z0-9.-]+$/i;

function assertEndpoint(endpoint: string | undefined): void {
	if (endpoint !== undefined && !isRootPath(endpoint)) {
		throw new TypeError('Analytics endpoint must be a same-origin path, such as "/relay/e"');
	}
}

function servesSite(domain: string | undefined, hostname: string | undefined): domain is string {
	if (!domain || !hostname || !SINGLE_SITE.test(domain)) return false;
	return hostname === domain || hostname.endsWith(`.${domain}`);
}

export interface AnalyticsOptions<Props extends AnalyticsProps = AnalyticsProps> {
	/** The Plausible site domain. Unset or empty turns measurement off. */
	domain: string | undefined;
	/**
	 * A same-origin path whose server forwards events to Plausible, such as `/relay/e`. Unset sends
	 * them straight to `https://plausible.io/api/event`, which content blockers often stop.
	 */
	endpoint?: `/${string}`;
	/**
	 * Maps each page path, percent-encoded as in `URL.pathname`, to the path Plausible records. It
	 * runs before query and referrer reduction. An event is dropped if it throws or returns anything
	 * but a root-relative path.
	 */
	reducePath?: (pathname: string) => string;
	/** Properties added to every pageview and event, read each time one is sent. */
	context?: () => AnalyticsPropValues<Props>;
}

export interface Analytics<EventName extends string, Props extends AnalyticsProps = AnalyticsProps> {
	trackEvent(name: EventName, props?: AnalyticsPropValues<Props>): void;
}

function requestFilter(
	sendable: ReadonlySet<string>,
	allowed: AnalyticsProps,
	reducePath: ((pathname: string) => string) | undefined,
) {
	// The tracker also sends class-tagged clicks and window.plausible calls, so filter here.
	// Engagement events reuse the pageview's transformed URL and properties.
	return ({ p, $: _revenue, ...payload }: PlausibleRequestPayload): PlausibleRequestPayload | null => {
		if (!sendable.has(payload.n)) return null;
		try {
			const props = allowAnalyticsProps(allowed, p);
			return {
				...payload,
				u: reduceAnalyticsUrl(payload.u, reducePath),
				r: sanitizeAnalyticsReferrer(payload.r ?? '') ?? null,
				...(props && { p: props }),
			};
		} catch {
			return null;
		}
	};
}

const BUILTIN_THEMES = ['dark', 'light'] as const;
const BUILTIN_LOCALES = ['en', 'fr', 'es'] as const;
const THEME_SWITCH_EVENT = 'theme_switch';

const BUILTIN_PROPS: AnalyticsProps = {
	theme: BUILTIN_THEMES,
	locale: BUILTIN_LOCALES,
};

type AnalyticsTheme = (typeof BUILTIN_THEMES)[number];

function isAnalyticsTheme(value: unknown): value is AnalyticsTheme {
	return value === 'dark' || value === 'light';
}

function readDocumentTheme(): AnalyticsTheme | undefined {
	const root = globalThis.document?.documentElement;
	const value = root?.dataset?.theme ?? root?.getAttribute?.('data-theme');
	return isAnalyticsTheme(value) ? value : undefined;
}

function readDocumentLocale(): string | undefined {
	const raw = globalThis.document?.documentElement?.lang?.trim();
	if (!raw) return undefined;
	return raw.split(/[-_]/, 1)[0]?.toLowerCase() || undefined;
}

function readDocumentContext(): Record<string, string> {
	const theme = readDocumentTheme();
	const locale = readDocumentLocale();
	return {
		...(locale && { locale }),
		...(theme && { theme }),
	};
}

function readCustomProperties(
	allowed: AnalyticsProps,
	context: (() => AnalyticsPropValues<AnalyticsProps>) | undefined,
): Record<string, string> {
	const merged: Record<string, unknown> = { ...readDocumentContext() };
	if (context) {
		try {
			for (const [key, value] of Object.entries(context() ?? {})) {
				if (value !== undefined) merged[key] = value;
			}
		} catch {
			// The tracker calls customProperties inside history.pushState, so a failing context must not throw.
		}
	}
	return allowAnalyticsProps(allowed, merged) ?? {};
}

function watchThemeChanges(allowed: AnalyticsProps): void {
	const doc = globalThis.document;
	if (!doc?.addEventListener) return;
	let lastTheme = readDocumentTheme();
	doc.addEventListener('themechange', (event: Event) => {
		const detailTheme = (event as CustomEvent<{ theme?: unknown }>).detail?.theme;
		const next = isAnalyticsTheme(detailTheme) ? detailTheme : readDocumentTheme();
		if (!next) return;
		if (lastTheme === undefined) {
			lastTheme = next;
			return;
		}
		if (next === lastTheme) return;
		lastTheme = next;
		const kept = allowAnalyticsProps(allowed, { theme: next });
		track(THEME_SWITCH_EVENT, kept ? { props: kept } : {});
	});
}

/**
 * Starts cookieless Plausible measurement: pageviews (including client-side navigation),
 * automatic `theme` and `locale` properties from the document (overridable via `context`),
 * automatic `theme_switch` events on `themechange` transitions, and `trackEvent` for the preset's
 * events. Nothing is sent unless `domain` is one site and the page is served from it or one of
 * its subdomains, so local, preview and fork hosts stay silent; without a browser location it
 * returns a no-op. Call it once per page load: a second start throws, as does an `endpoint` that
 * isn't a same-origin path.
 */
export function createAnalytics<
	const EventName extends string,
	const Props extends AnalyticsProps = Record<never, never>,
>(
	preset: AnalyticsPreset<EventName, Props>,
	{ domain, endpoint, reducePath, context }: AnalyticsOptions<Props>,
): Analytics<EventName, Props> {
	assertEndpoint(endpoint);
	if (!servesSite(domain, globalThis.location?.hostname)) return { trackEvent() {} };
	const allowed: AnalyticsProps = { ...BUILTIN_PROPS, ...preset.props };
	init({
		domain,
		...(endpoint && { endpoint }),
		customProperties: () => readCustomProperties(allowed, context),
		transformRequest: requestFilter(
			new Set(['pageview', THEME_SWITCH_EVENT, ...preset.events]),
			allowed,
			reducePath,
		),
	});
	watchThemeChanges(allowed);
	return {
		trackEvent(name, props) {
			const kept = allowAnalyticsProps(allowed, props);
			track(name, kept ? { props: kept } : {});
		},
	};
}
