import { getSupportedLocale } from '#lib/i18n/locales.js';
import { defaultSiteConfiguration, resolveFeatures } from '#lib/constants/defaultSiteConfig.js';

export async function load({ locals, url, params, cookies }) {
	const userSettings = locals.userSettings;
	const librisSession = locals.librisSession;
	const dismissedBanner3 = locals.dismissedBanner3;
	const locale = getSupportedLocale(params?.lang); // will use default locale if no lang param

	// create dependency to react to _r changes
	url.searchParams.get('_r');
	const subsetMapping = locals.subsetMapping;

	const siteName = locals.site?.name;
	const siteTranslations = locals.site?.configuration?.locales;
	const logo = locals.site ? locals.site.configuration?.logo : defaultSiteConfiguration.logo;
	const heroImage = locals.site?.configuration?.heroImage ?? defaultSiteConfiguration.heroImage;
	const features = resolveFeatures(locals.site?.configuration?.features);
	const footer = locals.site
		? (locals.site.configuration?.footer ?? [])
		: defaultSiteConfiguration.footer;
	const appMenuItems = locals.site?.configuration
		? (locals.site.configuration?.appMenu ?? [])
		: defaultSiteConfiguration.appMenu;
	const qualifierSuggestions = locals.qualifierSuggestionsByLocale[locale];
	const matomoId = locals.siteConfig.matomoId;
	const siteHost = locals.siteConfig.hosts?.[0];
	const siteBase = siteHost
		? siteHost.endsWith('.localhost')
			? `http://${siteHost}${url.port ? `:${url.port}` : ''}`
			: `https://${siteHost}`
		: undefined;

	return {
		userSettings,
		librisSession,
		dismissedBanner3,
		subsetMapping,
		siteName,
		siteTranslations,
		logo,
		heroImage,
		features,
		footer,
		appMenuItems,
		qualifierSuggestions,
		matomoId,
		siteBase,
		initialCookieConsentModal: !cookies.get('cc_cookie')
	};
}
