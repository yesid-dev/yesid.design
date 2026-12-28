import type { SiteHeaderLabels, SiteHeaderLink, SiteHeaderMenuGroup, SiteHeaderMenuItem } from '@yesid/ui/layout';

/** The Gallery header's data, shared by its route and its browser spec. */
export const HOME = '/site-header';
export const LOCALES = ['en', 'fr'] as const;
export const LANGUAGE_NAMES = { en: 'English', fr: 'Français', es: 'Español' };
export const LANGUAGE_LABEL = 'Language';
export const SEARCH_LABEL = 'Search';
export const LINKS: readonly SiteHeaderLink[] = [
	{ href: HOME, label: 'Header', current: true },
	{ href: '/listing-frame', label: 'List', priority: 2 },
	{ href: '/detail-frame', label: 'Detail', priority: 3 },
];
/** Long labels keep every priority tier: one long priority-1 label shows on phones too. */
export const LONG_LINKS: readonly SiteHeaderLink[] = [
	{ href: HOME, label: 'Accueil et tableau de bord', current: true },
	{ href: '/listing-frame', label: 'Toutes les réalisations', priority: 2 },
	{ href: '/detail-frame', label: 'Études de cas et détails', priority: 3 },
];
export const MENU_ITEMS: readonly SiteHeaderMenuItem[] = [
	{ href: HOME, label: 'Header', subtitle: 'This page', current: true },
	{ href: '/listing-frame', label: 'Listing', subtitle: 'Listing frame' },
	{ href: '/detail-frame', label: 'Detail', subtitle: 'Detail frame' },
	{ href: 'https://example.com', label: 'Elsewhere', external: true, ariaLabel: 'Elsewhere (opens in a new tab)' },
];
export const LONG_MENU_LABELS = {
	en: ['Network', 'Worst trips and vehicles', 'Methods', 'Open data'],
	fr: ['Réseau', 'Trajets les moins fiables', 'Méthode', 'Données brutes'],
} as const;

/**
 * Group headings for the grouped menu fixtures: two groups (the compact shell) and four groups (the
 * organized-column layout), in English and in longer French copy. Items are dealt from MENU_ITEMS in
 * order, so every destination appears once and group order is the reading order.
 */
export const MENU_GROUP_LABELS = {
	en: {
		2: ['Explore routes', 'More destinations'],
		4: ['Explore every route', 'Read the listing', 'Inspect a detail', 'Follow the work elsewhere'],
		5: ['Services', 'Client projects', 'My projects', 'Explore', 'Connect'],
	},
	fr: {
		2: ['Parcourir les routes', 'Autres destinations'],
		4: [
			'Parcourir chaque route et destination',
			'Lire la liste et ses filtres',
			'Examiner une fiche ou une étude de cas',
			'Suivre le travail ailleurs',
		],
		5: ['Services', 'Projets clients', 'Mes projets', 'Explorer', 'Contact'],
	},
} as const;

export const FIVE_COLUMN_GROUPS: Record<'en' | 'fr', readonly SiteHeaderMenuGroup[]> = {
	en: [
		{
			id: 'services',
			label: 'Services',
			mobileCollapse: 'collapsed',
			items: [
				{ href: '/services/web', label: 'Web & Digital Presence' },
				{ href: '/services/automation', label: 'Workflow Automation' },
				{ href: '/services/analytics', label: 'Analytics & Dashboards' },
				{ href: '/services/software', label: 'Software & Databases' },
			],
		},
		{
			id: 'clientProjects',
			label: 'Client projects',
			mobileCollapse: 'collapsed',
			items: [
				{ href: '/projects/cafe-arona', label: 'Café Arona' },
				{ href: '/projects/vitreva', label: 'Vitreva' },
			],
		},
		{
			id: 'myProjects',
			label: 'My projects',
			mobileCollapse: 'collapsed',
			items: [
				{ href: '/projects/transit', label: 'Transit' },
				{ href: '/projects/yesid-dev', label: 'yesid.dev' },
				{ href: '/projects/yesid-design', label: 'yesid.design' },
			],
		},
		{
			id: 'explore',
			label: 'Explore',
			items: [
				{ href: HOME, label: 'Header', current: true },
				{ href: '/listing-frame', label: 'Listing' },
				{ href: '/detail-frame', label: 'Detail' },
			],
		},
		{
			id: 'connect',
			label: 'Connect',
			items: [
				{ href: 'https://example.com', label: 'Client login', external: true },
				{ href: '/contact', label: 'Contact' },
			],
		},
	],
	fr: [
		{
			id: 'services',
			label: 'Services',
			mobileCollapse: 'collapsed',
			items: [
				{ href: '/fr/services/web', label: 'Présence web et numérique' },
				{ href: '/fr/services/automation', label: 'Automatisation de flux' },
				{ href: '/fr/services/analytics', label: 'Analytique et tableaux de bord' },
				{ href: '/fr/services/software', label: 'Logiciels et bases de données' },
			],
		},
		{
			id: 'clientProjects',
			label: 'Projets clients',
			mobileCollapse: 'collapsed',
			items: [
				{ href: '/fr/projects/cafe-arona', label: 'Café Arona' },
				{ href: '/fr/projects/vitreva', label: 'Vitreva' },
			],
		},
		{
			id: 'myProjects',
			label: 'Mes projets',
			mobileCollapse: 'collapsed',
			items: [
				{ href: '/fr/projects/transit', label: 'Transit' },
				{ href: '/fr/projects/yesid-dev', label: 'yesid.dev' },
				{ href: '/fr/projects/yesid-design', label: 'yesid.design' },
			],
		},
		{
			id: 'explore',
			label: 'Explorer',
			items: [
				{ href: HOME, label: 'En-tête', current: true },
				{ href: '/listing-frame', label: 'Liste' },
				{ href: '/detail-frame', label: 'Détail' },
			],
		},
		{
			id: 'connect',
			label: 'Contact',
			items: [
				{ href: 'https://example.com', label: 'Espace client', external: true },
				{ href: '/fr/contact', label: 'Nous joindre' },
			],
		},
	],
};

export function menuGroupsFor(count: 2 | 4 | 5, locale: string): SiteHeaderMenuGroup[] {
	const lang = locale === 'fr' ? 'fr' : 'en';
	if (count === 5) return FIVE_COLUMN_GROUPS[lang].map((group) => ({ ...group, items: [...group.items] }));
	const labels = MENU_GROUP_LABELS[lang][count];
	const size = Math.ceil(MENU_ITEMS.length / count);
	return labels.map((label, index) => ({
		label,
		items: MENU_ITEMS.slice(index * size, (index + 1) * size),
	}));
}
export const LABELS = {
	skipToContent: 'Skip to content',
	openMenu: 'Open menu',
	closeMenu: 'Close menu',
	menu: 'Site menu',
	menuFooter: 'Navigation · All routes',
	theme: 'Dark theme',
	nav: 'Primary',
} satisfies SiteHeaderLabels;
export const languageHref = (locale: string) => `${HOME}?lang=${locale}`;
