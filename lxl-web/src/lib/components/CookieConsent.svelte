<script lang="ts">
	import { onMount } from 'svelte';
	import * as CookieConsent from 'vanilla-cookieconsent';
	import 'vanilla-cookieconsent/dist/cookieconsent.css';
	import '#lib/styles/cookieconsent.css';
	import svTranslations from '#lib/i18n/cookieConsent/sv.js';
	import enTranslations from '#lib/i18n/cookieConsent/en.js';
	import { page } from '$app/state';
	import { getMatomoTracker } from '#lib/contexts/matomo.js';
	import { getCookieConsentContext } from '#lib/contexts/cookieConsent.js';

	let cookieConsentContext = getCookieConsentContext();

	const matomoTracker = getMatomoTracker();

	const siteName = page.data.siteName ?? 'Libris';

	function withSiteName(translations: typeof svTranslations): typeof svTranslations {
		return JSON.parse(JSON.stringify(translations).replaceAll('{siteName}', siteName));
	}

	function syncMatomoConsent() {
		if (CookieConsent.acceptedCategory('analytics')) {
			$matomoTracker?.rememberConsentGiven();
		} else {
			$matomoTracker?.forgetConsentGiven();
		}
	}

	const config: CookieConsent.CookieConsentConfig = {
		root: '#cookie-consent-container',
		cookie: {
			name: page.data.consentCookieName ?? 'cc_cookie'
		},
		guiOptions: {
			consentModal: {
				layout: 'bar',
				position: 'bottom right'
			},
			preferencesModal: {
				layout: 'box'
			}
		},
		categories: {
			necessary: {
				readOnly: true,
				enabled: true
			},
			analytics: {
				autoClear: {
					cookies: [
						{
							name: /^_pk.*/
						}
					]
				}
			}
		},
		onConsent: syncMatomoConsent,
		onChange: syncMatomoConsent,
		onModalShow: () => {
			cookieConsentContext.visibleModal = true;
		},
		onModalHide: () => {
			cookieConsentContext.visibleModal = false;
		},
		language: {
			default: page.data.locale,
			translations: {
				sv: withSiteName(svTranslations),
				en: withSiteName(enTranslations)
			}
		}
	};

	onMount(() => {
		CookieConsent.run(config);
	});

	$effect(() => {
		if ($matomoTracker) {
			syncMatomoConsent();
		}
	});

	$effect(() => {
		CookieConsent.setLanguage(page.data.locale);
	});
</script>
