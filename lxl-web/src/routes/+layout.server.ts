import { getSupportedLocale } from '#lib/i18n/locales.js';
import { defaultSiteConfiguration, resolveFeatures } from '#lib/constants/defaultSiteConfig.js';
import { DEFAULT_SITE_ID } from '../env.js';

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
	// vanilla-cookieconsent always sets Domain=<hostname> on its cookie, which makes it visible to
	// subdomains (e.g. libris.kb.se -> uppsok.libris.kb.se). Use a separate cookie per subsite so
	// consent given on one site isn't implicitly applied to another.
	const consentCookieName =
		locals.siteConfig.id === DEFAULT_SITE_ID
			? 'cc_cookie'
			: `cc_cookie_${locals.siteConfig.id.replace(/[^A-Za-z0-9_-]/g, '_')}`;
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
		consentCookieName,
		siteBase,
		initialCookieConsentModal: !cookies.get(consentCookieName)
	};
}
