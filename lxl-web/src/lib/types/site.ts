import type { Translations } from '#lib/i18n/index.js';
import type { LocaleCode } from '#lib/i18n/locales.js';
import type { InferInput } from 'valibot';
import type { SearchResultsSchema } from '#lib/schemas/searchResult.js';

export interface FeaturedSearchConfig {
	headingByLang: Record<LocaleCode, string>;
	leadingTextByLang?: Record<LocaleCode, string>;
	footerTextByLang?: Record<LocaleCode, string>;
	findHref: string;
	previewParams: InferInput<typeof SearchResultsSchema>;
	showAllLabelByLang?: Record<LocaleCode, string>;
}

export interface FeaturedCategoryConfig {
	id: string;
	href: string;
	labelByLang: Record<LocaleCode, string>;
}

export interface Features {
	specialCollections: boolean;
	myPages: boolean;
	favouriteLibraries: boolean;
	holdings: boolean;
	resourceImages: boolean;
	resourceImagesHorizontal: boolean;
}

export const FOOTER_COOKIES_HREF = '[cookies]';

export interface FooterLink {
	titleKey: string;
	href: string;
}

export interface FooterSection {
	id: string;
	titleKey: string;
	items: FooterLink[];
}

export interface AppMenuItem {
	titleKey: string;
	href: string;
}

/**
 * Filters are referenced by full IRI, compact IRI (e.g. "swepub:funder") or slug (e.g. "contributor").
 */
export interface FiltersConfig {
	/** IRI of a PartialCollectionView of filter groups, shown on the filter help page */
	help?: string;
	/** Only suggest filters in `help` (and featured/boosted) instead of all search filters in vocab */
	onlySuggestFromHelp?: boolean;
	/** Shown as suggestions before typing, and boosted in type-ahead */
	featured?: string[];
	/** Boosted in type-ahead */
	boosted?: string[];
	/** Never suggested nor shown on the help page */
	exclude?: string[];
}

export interface Site {
	name: string;
	searchSite?: string;
	configuration?: {
		themeName?: string;
		favicon?: string;
		// name of a logo in `#lib/constants/siteLogos.ts`
		logo?: string;
		// file name of an image in `#lib/assets/img/hero/` or an absolute URL.
		heroImage?: string;
		locales?: Translations;
		features?: Partial<Features>;
		footer?: FooterSection[];
		appMenu?: AppMenuItem[];
		featuredSearches?: FeaturedSearchConfig[];
		featuredSearches2?: FeaturedSearchConfig[];
		featuredCategories?: FeaturedCategoryConfig[];
		filters?: FiltersConfig;
		articles?: {
			about?: {
				articleBodyByLang?: Record<LocaleCode, string>;
			};
			help?: {
				articleBodyByLang?: Record<LocaleCode, string>;
			};
			helpFilters?: {
				articleBodyByLang?: Record<LocaleCode, string>;
			};
		};
	};
}
