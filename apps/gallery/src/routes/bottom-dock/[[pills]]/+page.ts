import { error } from '@sveltejs/kit';
import type { EntryGenerator, PageLoad } from './$types';
import { PILLS, type PillSet } from '../pills';

export const entries: EntryGenerator = () => [{ pills: '' }, ...Object.keys(PILLS).map((pills) => ({ pills }))];

export const load: PageLoad = ({ params }) => {
	const pills = params.pills ?? 'contents-rails';
	if (!Object.hasOwn(PILLS, pills)) error(404, 'Unknown pill set');
	return PILLS[pills as PillSet];
};
