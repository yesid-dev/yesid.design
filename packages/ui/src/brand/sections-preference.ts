import { SECTIONS_CHOICE_KEY, SECTIONS_READY_EVENT } from './section-state.js';

export function noteSectionReady(): void {
	if (typeof document !== 'undefined') document.dispatchEvent(new Event(SECTIONS_READY_EVENT));
}

/** Stores the private origin-wide bulk choice. */
export function rememberSections(open: boolean): void {
	if (typeof document === 'undefined') return;
	const choice = open ? 'expanded' : 'collapsed';
	document.documentElement.dataset.sectionsChoice = choice;
	// Keep an explicit in-document bulk choice authoritative even if persistence is blocked.
	document.documentElement.dataset.sectionsSaved = '';
	try { localStorage.setItem(SECTIONS_CHOICE_KEY, choice); } catch {}
}
