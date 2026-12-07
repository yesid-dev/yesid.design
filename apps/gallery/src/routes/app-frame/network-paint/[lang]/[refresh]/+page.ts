import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () =>
	['en', 'fr'].flatMap((lang) => ['refresh', 'quiet', 'announcement', 'long', 'article'].map((refresh) => ({ lang, refresh })));

export const load: PageLoad = ({ params }) => ({
	lang: params.lang === 'fr' ? 'fr' : 'en',
	variant: ['announcement', 'refresh', 'long', 'article'].includes(params.refresh) ? params.refresh : 'quiet',
});
