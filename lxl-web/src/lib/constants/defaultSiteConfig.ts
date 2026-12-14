import { PUBLIC_FJARRLAN_URL } from '$app/env/public';
import defaultSiteConfigJson from '#lib/assets/json/defaultSiteConfig.json';
import type {
	AppMenuItem,
	FeaturedCategoryConfig,
	FeaturedSearchConfig,
	Features,
	FiltersConfig,
	FooterSection,
	Site
} from '#lib/types/site.js';

interface DefaultSiteConfiguration extends NonNullable<Site['configuration']> {
	themeName: string;
	favicon: string;
	logo: string;
	heroImage: string;
	features: Features;
	footer: FooterSection[];
	appMenu: AppMenuItem[];
	featuredSearches: FeaturedSearchConfig[];
	featuredSearches2: FeaturedSearchConfig[];
	featuredCategories: FeaturedCategoryConfig[];
	filters: FiltersConfig;
}

export const defaultSiteConfiguration: DefaultSiteConfiguration = JSON.parse(
	JSON.stringify(defaultSiteConfigJson).replaceAll(
		'${PUBLIC_FJARRLAN_URL}',
		PUBLIC_FJARRLAN_URL ?? ''
	)
).lxlwebConfiguration;

export function resolveFeatures(overrides?: Partial<Features>): Features {
	return { ...defaultSiteConfiguration.features, ...overrides };
}
