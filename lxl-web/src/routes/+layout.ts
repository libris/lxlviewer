import { getTranslator } from '#lib/i18n/index.js';
import { baseLocale, getSupportedLocale, initLocalizeHref } from '#lib/i18n/locales.js';

export async function load({ params, data, url }) {
	const locale = getSupportedLocale(params?.lang); // will use default locale if no lang param
	const t = await getTranslator(locale, data.siteTranslations);
	const localizeHref = initLocalizeHref(locale, url);

	const base = locale === baseLocale ? '/' : `/${locale}`;
	const userSettings = data.userSettings;
	const librisSession = data.librisSession;
	const dismissedBanner3 = data.dismissedBanner3;
	const subsetMapping = data.subsetMapping;
	const siteName = data.siteName;
	const siteBase = data.siteBase;
	const logo = data.logo;
	const heroImage = data.heroImage;
	const features = data.features;
	const footer = data.footer;
	const appMenuItems = data.appMenuItems;
	const qualifierSuggestions = data.qualifierSuggestions;
	const matomoId = data.matomoId;
	const consentCookieName = data.consentCookieName;
	const initialCookieConsentModal = data.initialCookieConsentModal;

	return {
		locale,
		t,
		localizeHref,
		base,
		userSettings,
		librisSession,
		dismissedBanner3,
		subsetMapping,
		siteName,
		siteBase,
		logo,
		heroImage,
		features,
		footer,
		appMenuItems,
		qualifierSuggestions,
		matomoId,
		consentCookieName,
		initialCookieConsentModal
	};
}
