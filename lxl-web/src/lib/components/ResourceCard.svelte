<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import placeholder from '#lib/assets/img/placeholder.svg';
	import type { SearchResultItem } from '#lib/types/search.ts';
	import { Fmt, JsonLd, LensType } from '#lib/types/xl.ts';
	import { LxlLens } from '#lib/types/display.ts';
	import { Elem, HeadingElem, ShowLabelsOptions } from '#lib/types/decoratedData.ts';
	import type { ViewMode } from '#lib/types/userSettings.ts';
	import { normalizeId } from '#lib/utils/http.ts';
	import { bookAspectRatio } from '#lib/utils/bookAspectRatio.ts';
	import { isResourceNode } from '#lib/utils/resourceData.ts';
	import getInstanceData from '#lib/utils/getInstanceData.ts';
	import { asAdjacentSearchResult } from '#lib/utils/adjacentSearchResult.ts';
	import ResourceCardSelect from '#lib/components/ResourceCardSelect.svelte';
	import TypeIcon from '#lib/components/TypeIcon.svelte';
	import DecoratedData2 from '#lib/components/DecoratedData2.svelte';
	import ResourceCardActions from '#lib/components/ResourceCardActions.svelte';
	import SearchItemDebug from '#lib/components/find/SearchItemDebug.svelte';
	import IconArrowRight from '~icons/bi/arrow-right';

	type Props = {
		item: SearchResultItem;
		itemNo?: number;
		variant?: ViewMode;
		selectable?: boolean;
		allowImage?: boolean;
		linkToResource?: boolean;
		hideType?: boolean;
		allowLinks?: boolean;
		allowActions?: boolean;
		allowPopovers?: boolean;
		suppressProperty?: string[];
		headingElement?: HeadingElem;
		aspectRatio?: 'square' | 'landscape'; // only used for collections on startpage todo: remove
		lazyImage?: boolean;
		highPriorityImage?: boolean;
		fadeInImage?: boolean;
	};

	let {
		item,
		itemNo = undefined,
		variant = 'default',
		selectable = false,
		allowImage = true,
		linkToResource = true,
		hideType = false,
		allowLinks = true,
		allowActions = true,
		allowPopovers = true,
		suppressProperty = undefined,
		headingElement = HeadingElem.H2,
		aspectRatio = 'square',
		lazyImage = false,
		highPriorityImage = false,
		fadeInImage = false
	}: Props = $props();

	let id = $derived(normalizeId(item[JsonLd.ID]) ?? '');
	let titleId = $derived(`card-title-${id}`);
	let bodyId = $derived(`card-body-${id}`);
	let footerId = $derived(`card-footer-${id}`);
	const isPerson = $derived(item[JsonLd.TYPE] === 'Person');
	let loadedImage = $state(false);

	const defaultCard = $derived(variant === 'default');
	const galleryCard = $derived(variant === 'gallery');
	const compactCard = $derived(variant === 'compact');
	const isBibliography = $derived(item[JsonLd.TYPE] === 'Bibliography' && item?.sigel);

	const resourceLink = $derived.by(() => {
		if (!linkToResource) return undefined;
		const url = new URL(page.url.origin + page.data.localizeHref(id));
		const _q = page.url.searchParams.get('_q')?.trim();
		if (_q && _q !== '*') {
			url.searchParams.append('_q', _q);
			return url.toString();
		}
		return url.toString();
	});

	const webCardHeaderTop = $derived(
		isResourceNode(item[LensType.WebCardHeaderTop]) &&
			item[LensType.WebCardHeaderTop]?.[Fmt.DISPLAY].length > 0
			? item[LensType.WebCardHeaderTop]
			: undefined
	);
	const webCardHeaderExtra = $derived(
		isResourceNode(item[LensType.WebCardHeaderExtra]) &&
			item[LensType.WebCardHeaderExtra]?.[Fmt.DISPLAY].length > 0
			? item[LensType.WebCardHeaderExtra]
			: undefined
	);
	const cardBody = $derived(
		isResourceNode(item[LxlLens.CardBody]) && item[LxlLens.CardBody][Fmt.DISPLAY]?.length
			? item[LxlLens.CardBody]
			: undefined
	);
	const cardFooter = $derived(
		isResourceNode(item[LensType.WebCardFooter]) &&
			item[LensType.WebCardFooter][Fmt.DISPLAY]?.length
			? item[LensType.WebCardFooter]
			: undefined
	);

	function passAlongAdjacentSearchResults(event: MouseEvent) {
		event.preventDefault();
		goto((event.currentTarget as HTMLAnchorElement).href, {
			state: {
				...page.state,
				adjacentSearchResults: page.data.searchResult
					? [asAdjacentSearchResult(page.data.searchResult)]
					: []
			}
		});
	}

	function formatNumItems(n: number | undefined) {
		if (!n) return null;
		const digits = Math.floor(Math.log10(n)) + 1;
		const factor = Math.pow(10, digits - 2);
		const rounded = Math.floor(n / factor) * factor;
		return rounded.toLocaleString();
	}
</script>

{#snippet cardHeaderTop(element: Elem)}
	<svelte:element this={element} class={['card-header-top', galleryCard && 'line-clamp-2']}>
		<TypeIcon type={item.typeForIcon} class="text-2xs mr-px mb-px inline align-text-bottom" />
		<span class="font-medium">
			{compactCard ? item.selectTypeStr || item.typeStr : item.typeStr}
		</span>
		{#if webCardHeaderTop}
			<span class="divider">{' · '}</span>
			<DecoratedData2
				data={webCardHeaderTop}
				showLabels={ShowLabelsOptions.Never}
				allowLinks={linkToResource ? allowLinks : false}
				{allowPopovers}
				parent={Elem.Span}
				skipOuter={true}
			/>
		{/if}
	</svelte:element>
{/snippet}

{#snippet image()}
	<div
		class={[
			defaultCard && 'pointer-events-none relative flex',
			galleryCard && [
				'resource-image mx-auto mb-2 flex w-full items-end justify-center',
				aspectRatio === 'square' && 'aspect-square rounded-lg'
			]
		]}
	>
		{#if item.image}
			<img
				src={item.image.url}
				width={item.image.widthPx > 0 ? item.image.widthPx : undefined}
				height={item.image.heightPx > 0 ? item.image.heightPx : undefined}
				alt=""
				loading={lazyImage ? 'lazy' : undefined}
				fetchpriority={highPriorityImage ? 'high' : undefined}
				class={[
					isPerson ? 'aspect-square rounded-full object-cover' : 'object-contain',
					defaultCard && ['object-top', !isPerson && 'aspect-2/3'],
					galleryCard && ['w-full object-bottom', aspectRatio === 'square' && 'aspect-square'],
					compactCard && 'aspect-square object-top',
					fadeInImage && [
						'transition-opacity',
						!loadedImage && 'opacity-0 motion-reduce:opacity-100 noscript:opacity-100'
					]
				]}
				onload={fadeInImage ? () => (loadedImage = true) : undefined}
			/>
		{:else}
			<div
				class={[
					'flex items-center justify-center',
					galleryCard && ['relative w-full', aspectRatio === 'square' && 'aspect-square']
				]}
			>
				<img
					src={placeholder}
					alt=""
					class={[
						'placeholder',
						defaultCard && 'object-cover object-top',
						galleryCard && 'h-full object-cover',
						compactCard && 'object-contain object-top',
						isPerson ? 'rounded-full' : galleryCard ? 'rounded-lg' : 'rounded-sm',
						!compactCard && bookAspectRatio(item.typeForIcon) && 'aspect-3/4'
					]}
				/>
				<TypeIcon
					type={item.typeForIcon}
					class={`absolute ${
						galleryCard
							? '@4xs:size-14! size-10 text-neutral-300'
							: compactCard
								? 'text-lg text-neutral-400'
								: 'text-2xl text-neutral-400'
					}`}
				/>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet heading()}
	<DecoratedData2
		data={item[LxlLens.CardHeading]}
		showLabels={ShowLabelsOptions.Never}
		allowLinks={resourceLink ? allowLinks : false}
		{allowPopovers}
		parent={resourceLink ? Elem.A : Elem.Span}
		skipOuter={true}
	/>
{/snippet}

{#snippet bibliographyLink()}
	<!-- numberOfItems doesn't include count from parts on parent bibliographies with parts.
    Some parents have a small number of instances directly linked to them instead of 0.
    Only show count if it looks "correct", i.e. large enough -->
	{@const numItems = formatNumItems(
		item?.numberOfItems && item.numberOfItems > 100 ? item?.numberOfItems : undefined
	)}
	<a
		href={page.data.localizeHref(`/find?_q=bibliography:"sigel:${item.sigel}"`)}
		class={[
			'block mt-2 text-sm ease-in-out hover:text-link focus:text-link hover:underline focus:underline [&>svg]:mb-0.5 [&>svg]:transition-transform hover:[&>svg]:translate-x-1'
		]}
	>
		<span class="font-medium">{page.data.t('search.exploreCollection')}</span>{numItems &&
			` (${page.data.t('general.approx')} ${numItems} ${page.data.t('search.hits')})`}
		<IconArrowRight class={['mx-0.5 inline size-4 transition-transform']} />
	</a>
{/snippet}

<div class="resource-card-container h-full @container/card">
	<article
		{id}
		class={[
			'resource-card grid w-full gap-x-4 transition-colors print:break-inside-avoid',
			variant,
			!page.data.features.resourceImages && 'no-image',
			variant === 'default' && 'p-3',
			compactCard && 'px-2 lg:px-3 py-1.5',
			selectable && 'selectable'
		]}
		data-testid="resource-card"
	>
		{#if selectable}
			<ResourceCardSelect {id} {itemNo} {titleId} {variant} />
		{/if}
		{#if allowImage}
			<!-- image -->
			{#if resourceLink}
				<a
					class="card-image resource-link"
					href={resourceLink}
					aria-labelledby={titleId}
					aria-describedby={`${bodyId} ${footerId}`}
					tabindex="-1"
					onclick={passAlongAdjacentSearchResults}
				>
					{@render image()}
				</a>
			{:else}
				<div class="card-image">{@render image()}</div>
			{/if}
		{/if}
		<div class={['card-content', !compactCard && 'flex flex-col', compactCard && '@2xl/card:grid']}>
			<header id={titleId} class="card-title">
				<!-- header-top -->
				{#if item.typeStr && !hideType && !compactCard}
					{@render cardHeaderTop(Elem.P)}
				{/if}
				<hgroup>
					<!-- heading -->
					<svelte:element
						this={headingElement}
						class={[
							'card-header-title decorated-heading',
							defaultCard && 'text-base',
							galleryCard && 'text-base line-clamp-3',
							compactCard && 'text-sm line-clamp-2'
						]}
					>
						{#if resourceLink}
							<a
								href={resourceLink}
								class="resource-link hover:text-link focus:text-link hover:underline focus:underline"
								aria-describedby={`${bodyId} ${footerId}`}
								onclick={passAlongAdjacentSearchResults}
							>
								{@render heading()}
							</a>
						{:else}
							<span class="block">{@render heading()}</span>
						{/if}
					</svelte:element>
				</hgroup>
				{#if webCardHeaderExtra && defaultCard}
					<!-- header extra -->
					<p class={['card-header-extra', galleryCard && 'mt-1 line-clamp-2']}>
						<DecoratedData2
							data={webCardHeaderExtra}
							showLabels={ShowLabelsOptions.DefaultOn}
							{allowLinks}
							{allowPopovers}
							parent={Elem.P}
							skipOuter={true}
						/>
					</p>
				{/if}
				{#if item['_workTitle2'] && isResourceNode(item['_workTitle2']) && defaultCard}
					<!-- work title 2 -->
					<p class="card-header-extra">
						<DecoratedData2
							data={item['_workTitle2']}
							showLabels={ShowLabelsOptions.DefaultOff}
							{allowLinks}
							{allowPopovers}
							parent={Elem.P}
							skipOuter={true}
						/>
					</p>
				{/if}
			</header>
			{#if cardBody}
				<!-- card-body -->
				<div class={['card-body text-sm', !compactCard && 'mt-1']} id={bodyId}>
					<DecoratedData2
						data={cardBody}
						showLabels={ShowLabelsOptions.DefaultOff}
						limit={{
							contribution: defaultCard ? 3 : 1,
							hasPart: 5,
							related: 5,
							broader: 5,
							narrower: 5,
							identifiedBy: 3
						}}
						suppressProperty={[
							'isPartOf.identifiedBy',
							'isPartOf.publication',
							...(suppressProperty || [])
						]}
						allowLinks={true}
						{allowPopovers}
						parent={Elem.Div}
						skipOuter={true}
					/>
				</div>
			{/if}
		</div>
		{#if item.selectTypeStr || cardFooter || isBibliography}
			<!-- card-footer -->
			<footer id={footerId} class={['card-footer', compactCard ? '@2xl/card:grid' : 'mt-1']}>
				{#if compactCard}
					{@render cardHeaderTop(Elem.Span)}
				{/if}
				{#if isBibliography}
					{@render bibliographyLink()}
				{/if}
				{#if item.selectTypeStr && !compactCard}
					<span class="select-type-str text-body font-medium">
						{item.selectTypeStr}
					</span>
				{/if}
				{#if item.selectTypeStr && cardFooter && !compactCard}
					<span class="divider whitespace-pre-wrap">{'·'}</span>
				{/if}
				{#if cardFooter}
					<span class="card-footer-details">
						{#each cardFooter?.[Fmt.DISPLAY] as obj, index (index)}
							{#if obj[Fmt.PROP] === 'hasInstance'}
								{@const instances = getInstanceData(obj[Fmt.VALUE])}
								{#if instances?.years}
									{#if instances.count > 1}
										<span class="instances-years">
											{instances?.count}
											{page.data.t('search.editions')}
											{`(${instances.years})`}
										</span>
									{:else}
										{instances.years}
									{/if}
								{/if}
								{#if instances?.count === 1 && isResourceNode(obj[Fmt.VALUE])}
									{#each obj[Fmt.VALUE]?.[Fmt.DISPLAY] as obj2, index (index)}
										<!-- FIXME we need publication for year, but don't want to show it again with the year -->
										{#if obj2[Fmt.PROP] === 'publication' && !obj2[Fmt.VALUE]}
											<span class="divider">{'·'}</span>
											<DecoratedData2
												data={obj2}
												showLabels={ShowLabelsOptions.Never}
												allowLinks={false}
												{allowPopovers}
												parent={Elem.Span}
												skipOuter={true}
											/>
										{/if}
									{/each}
								{/if}
							{:else}
								<span>
									<DecoratedData2
										data={obj}
										showLabels={ShowLabelsOptions.Never}
										allowLinks={true}
										{allowPopovers}
										parent={Elem.Span}
										limit={{ editionStatement: 1, publication: 1, identifier: 1 }}
									/>
								</span>
							{/if}
						{/each}
					</span>
				{/if}
			</footer>
		{/if}
		{#if allowActions}
			<!-- card actions -->
			<ResourceCardActions {item} {id} {variant} />
		{/if}
		{#if item._debug && defaultCard}
			<!-- debug -->
			<SearchItemDebug debugInfo={item._debug} />
		{/if}
	</article>
</div>

<style lang="postcss">
	.resource-card {
		&.default {
			/* default variant */
			grid-template-columns: 64px 1fr auto;
			grid-template-areas:
				'image content content'
				'image footer footer'
				'actions actions actions'
				'debug . .';

			@container card (min-width: 768px) {
				grid-template-columns: 72px 1fr auto;
				column-gap: calc(var(--spacing) * 6);
				padding-inline: calc(var(--spacing) * 6);
				padding-block: calc(var(--spacing) * 4);
			}

			@container card (min-width: 640px) {
				grid-template-areas:
					'image content content'
					'image content content'
					'image footer actions'
					'debug . .';
			}

			/* selectable default */
			&.selectable {
				grid-template-columns: minmax(0px, auto) 64px 1fr auto;
				column-gap: calc(var(--spacing) * 3);
				grid-template-areas:
					'select image content content'
					'select image footer footer'
					'. actions actions actions'
					'. debug . .';

				@container card (min-width: 768px) {
					grid-template-columns: minmax(0px, auto) 72px 1fr auto;
					column-gap: calc(var(--spacing) * 4);
					padding-inline: calc(var(--spacing) * 3);
				}

				@container card (min-width: 640px) {
					grid-template-areas:
						'select image content content'
						'select image content content'
						'. image footer actions'
						'. debug . .';
				}
			}
		}

		&.gallery {
			/* Gallery variant */
			grid-template-areas:
				'image'
				'select'
				'content'
				'footer'
				'actions';

			& :global(.person-extra),
			& :global(.contribution-role) {
				display: none;
			}

			&:has(.instances-years) .select-type-str,
			&:has(.instances-years) .select-type-str + .divider {
				display: none;
			}
		}

		&.compact {
			/* Compact variant */
			grid-template-columns: 48px 1fr 1fr;
			grid-template-areas:
				'image content content'
				'image footer actions';

			@container card (min-width: 672px) {
				grid-template-columns: 48px 3fr 2fr 220px;
				grid-template-areas: 'image content footer actions';
			}

			& :global(.person-extra),
			& :global(.contribution-role) {
				display: none;
			}

			&:has(.instances-years) .select-type-str,
			&:has(.instances-years) .select-type-str + .divider {
				display: none;
			}

			.card-header-top,
			.card-header-extra,
			.card-footer {
				font-size: var(--text-xs);
				color: var(--color-body);
				font-weight: var(--font-weight-normal);
			}

			& .card-content {
				column-gap: calc(var(--spacing) * 4);
				grid-template-columns: 3fr 2fr;
				grid-template-areas: 'title body';
			}

			& .card-footer {
				column-gap: calc(var(--spacing) * 4);
				grid-template-columns: 1fr 1fr;
				grid-template-areas: 'header-top footer-details';
			}

			&.selectable {
				/* selectable compact */
				grid-template-columns: minmax(20px, auto) 48px 1fr 1fr;
				grid-template-areas:
					'select image content content'
					'select image footer actions';

				@container card (min-width: 672px) {
					grid-template-columns: minmax(20px, auto) 48px 3fr 2fr 220px;
					grid-template-areas: 'select image content footer actions';
				}
			}
		}

		&.no-image {
			grid-template-columns: 0 1fr auto;
		}
	}

	.card-image {
		grid-area: image;
	}

	.card-content {
		grid-area: content;

		& :global(.contribution-role) {
			color: var(--color-subtle);
			font-size: var(--text-xs);
		}
	}

	.card-header-top {
		grid-area: header-top;
	}

	.card-title {
		grid-area: title;
	}

	.card-body {
		grid-area: body;
	}

	.card-footer {
		grid-area: footer;
	}

	.card-footer-details {
		grid-area: footer-details;
	}

	.card-body {
		&:global(:has(a.link)) {
			line-height: calc(var(--spacing) * 6);
		}
	}

	.card-header-extra {
		& :global(.Title-type) {
			display: none;
		}
	}

	.card-header-top,
	.card-header-extra,
	.card-footer {
		font-size: var(--text-2xs);
		color: var(--color-subtle);
		font-weight: var(--font-weight-normal);
	}

	.card-header-extra,
	.card-body {
		/* inline label in cards */

		& :global(dl) {
			margin-block: calc(var(--spacing) * 1);
		}

		& :global(dt) {
			display: inline-block;
			font-style: italic;
			font-size: var(--text-sm) !important;
			&::after {
				content: ': ';
			}
		}

		& :global(dd) {
			display: inline;
		}

		/* hasPart + part hack, should be combined into a virtual property */
		:global(dl[data-property='isPartOf']:has(+ *[data-property='part'])) {
			display: inline !important;
		}
		:global(dl[data-property='isPartOf'] + *[data-property='part']) {
			display: inline;
		}
		:global(dl[data-property='isPartOf'] + *[data-property='part'])::before {
			content: ' ; ';
		}
	}

	/* card in popover */
	:global(.popover .resource-card-container) {
		container-type: normal;

		& .resource-card {
			padding: calc(var(--spacing) * 1);
			padding-top: 0;
			column-gap: calc(var(--spacing) * 3);

			&:has(img.placeholder) {
				grid-template-columns: 1fr;
				grid-template-areas:
					'content'
					'footer';

				& .card-image {
					display: none;
				}
			}
		}
	}
</style>
