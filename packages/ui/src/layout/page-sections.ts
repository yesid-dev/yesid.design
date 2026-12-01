import { getContext, onDestroy, setContext } from 'svelte';

/**
 * The divider a `PageSections` draws between its sections. `dimension` is THE divider (D22); the
 * owner's 16 November 2026 ruling makes `hand-drawn` the yesid.dev page default at adoption, and
 * `hazard` is the kit tape kept for existing callers. Every value is a `Separator` variant.
 */
export type PageDivider = 'dimension' | 'hand-drawn' | 'hazard';

/**
 * How the hand-drawn page boundary is inked: `segmented` (default) lifts the pen four or five times
 * along the edge; `continuous` draws one unbroken stroke.
 */
export type PageBoundaryStroke = 'segmented' | 'continuous';

/**
 * The section registry behind `PageSections` and `PageSection` (D22). Every registered section
 * except the first is preceded by its boundary, so every section but the last ends with the
 * page's divider and none sits before the footer. Article headers share the hand-drawn sequence.
 * Order is registration order, which is document order on the server and during hydration;
 * once mounted, entries re-sort by document position,
 * so a section that mounts later still lands in its place. `divider` is a getter so a section reads
 * its parent's current choice and follows a change to the `PageSections` prop.
 */
export interface PageSectionEntry {
	kind: 'section' | 'article-header';
	element: HTMLElement | null;
	setPosition(position: PageSectionPosition): void;
}

export interface PageSectionPosition {
	sectionsBefore: number;
	headersBefore: number;
}

export interface PageSectionsRegistry {
	register(entry: PageSectionEntry): () => void;
	position(entry: PageSectionEntry): PageSectionPosition;
	refresh(): void;
	divider(): PageDivider;
	stroke(): PageBoundaryStroke;
}

const SECTIONS = Symbol('yesid-page-sections');
const SECTION = Symbol('yesid-page-section');

export function createPageSectionsRegistry(
	divider: () => PageDivider = () => 'dimension',
	stroke: () => PageBoundaryStroke = () => 'segmented',
): PageSectionsRegistry {
	const entries: PageSectionEntry[] = [];
	const ordered = (): PageSectionEntry[] => {
		if (!entries.every((entry) => entry.element?.isConnected)) return entries;
		return [...entries].sort((a, b) =>
			a.element!.compareDocumentPosition(b.element!) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
		);
	};
	const refresh = () => {
		let sectionsBefore = 0;
		let headersBefore = 0;
		for (const entry of ordered()) {
			entry.setPosition({ sectionsBefore, headersBefore });
			if (entry.kind === 'section') sectionsBefore++;
			else headersBefore++;
		}
	};
	return {
		register(entry) {
			entries.push(entry);
			return () => {
				const index = entries.indexOf(entry);
				if (index >= 0) entries.splice(index, 1);
				refresh();
			};
		},
		position(entry) {
			let sectionsBefore = 0;
			let headersBefore = 0;
			for (const preceding of ordered()) {
				if (preceding === entry) break;
				if (preceding.kind === 'section') sectionsBefore++;
				else headersBefore++;
			}
			return { sectionsBefore, headersBefore };
		},
		refresh,
		divider,
		stroke,
	};
}

export const providePageSections = (registry: PageSectionsRegistry): void => {
	setContext(SECTIONS, registry);
};

export const pageSectionsRegistry = (): PageSectionsRegistry | undefined =>
	getContext<PageSectionsRegistry | undefined>(SECTIONS);

/** Marks content inside a registered page section, so a `PageSection` nested in it stays plain. */
export const provideInsidePageSection = (inside: boolean): void => {
	setContext(SECTION, inside);
};

export const insidePageSection = (): boolean => getContext<boolean | undefined>(SECTION) === true;

export interface PageSectionRegistration {
	readonly registry: PageSectionsRegistry | undefined;
	setElement(element: HTMLElement | null): void;
}

/**
 * Registers a `PageSection` or `ArticleHeader` with `registry` for its lifetime, initializes its
 * position synchronously, and exposes `setElement` to refresh document order on mount/update.
 */
export function registerPageSection(
	registry: PageSectionsRegistry | undefined,
	kind: PageSectionEntry['kind'],
	setPosition: (position: PageSectionPosition) => void,
): PageSectionRegistration {
	if (!registry) {
		return { registry: undefined, setElement() {} };
	}
	const entry: PageSectionEntry = {
		kind,
		element: null,
		setPosition,
	};
	onDestroy(registry.register(entry));
	setPosition(registry.position(entry));
	return {
		registry,
		setElement(element) {
			entry.element = element;
			registry.refresh();
		},
	};
}
