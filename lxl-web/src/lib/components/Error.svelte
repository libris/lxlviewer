<script>
	import { page } from '$app/state';
	import getPageTitle from '#lib/utils/getPageTitle.js';
	import { getSiteLogo } from '#lib/constants/siteLogos.js';

	let { showHeader = false } = $props();
	const siteName = $derived(page.data.siteName || 'Libris');
	const logo = $derived(getSiteLogo(page.data.logo));

	function getErrorPageTitle() {
		if (page.status === 404) {
			return getPageTitle(page.data.t('errors.notFound'), page.data.siteName);
		}
		if (page.status === 410) {
			return getPageTitle(page.data.t('errors.gone'), page.data.siteName);
		}
		return getPageTitle(page.data.t('errors.somethingWentWrong'), page.data.siteName);
	}
</script>

<svelte:head>
	<title>{getErrorPageTitle()}</title>
</svelte:head>
{#if showHeader}
	<header class="flex justify-center pt-8 lg:pt-16">
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a href={page.data.localizeHref(page.data.base)} class="flex flex-row gap-2 no-underline">
			{#if logo}
				<img
					src={logo.src}
					width={logo.width}
					height={logo.height}
					alt=""
					class={['w-auto mb-0.5 h-6 sm:h-8.5 sm:pb-1 2xl:h-10.75']}
				/>
			{/if}
			<p class="font-display text-body text-2xl sm:text-3xl 2xl:text-4xl whitespace-nowrap">
				{siteName}
			</p>
		</a>
	</header>
{/if}
<div class="m-auto flex flex-col p-8 text-center">
	<h1 class="font-heading pb-1 text-3xl font-medium">{page.status}</h1>
	{#if page.status === 404}
		<h2 class="pb-4 text-lg font-medium">{page.data.t('errors.notFound')}</h2>
		<p>{page.data.t('errors.wrongLink')}</p>
		<p>
			{page.data.t('errors.sendEmail')}
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				class="link-subtle"
				href="mailto:libris@kb.se?subject={encodeURIComponent(
					page.data.t('errors.mailSubject')
				)}&body={encodeURIComponent(page.data.t('errors.mailBody'))} {page.url.href}"
				>{page.data.t('errors.customerService')}</a
			>{page.data.t('errors.followUp')}
		</p>
		<p class="pt-4">
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a class="link-subtle" href={page.data.localizeHref(page.data.base)}
				>{page.data.t('errors.backToStartPage')}</a
			>
		</p>
	{:else if page.status === 410}
		<h2 class="pb-4 text-lg font-medium">{page.data.t('errors.gone')}</h2>
		<p>{page.data.t('errors.goneDescription')}</p>
		<p class="pt-4">
			<a class="link-subtle" href={page.data.localizeHref(page.data.base)}
				>{page.data.t('errors.backToStartPage')}
			</a>
		</p>
	{:else if page.error}
		<h2 class="pb-4 text-lg font-medium">{page.data.t('errors.somethingWentWrong')}</h2>
		{#if page.error.errorId}
			<p>{page.data.t('errors.errorWithErrorId')}</p>
			<p class="pt-4">{page.data.t('errors.errorIdLabel')}: {page.error.errorId}</p>
		{:else}
			<p>{page.data.t('errors.errorWithoutErrorId')}</p>
		{/if}
	{/if}
</div>
