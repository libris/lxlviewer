import { error } from '@sveltejs/kit';
import { API_URL, AUXD_SECRET } from '$app/env/private';
import { getSupportedLocale } from '#lib/i18n/locales.js';
import { getTranslator } from '#lib/i18n/index.js';
import * as v from 'valibot';

import {
	Bibframe,
	type DisplayDecorated,
	Fmt,
	type FramedData,
	JsonLd,
	LensType
} from '#lib/types/xl.js';
import { LxlLens } from '#lib/types/display.js';
import { type ApiError } from '#lib/types/api.js';
import type {
	PartialCollectionView,
	ResourceSearchResult,
	SearchResultItem
} from '#lib/types/search.js';
import type { TableOfContentsItem } from '#lib/components/TableOfContents.svelte';
import type { HoldingsData, HoldingItem } from '#lib/types/holdings.js';
import { type Relation } from '#lib/types/relations.js';
import { Width } from '#lib/types/auxd.js';

import { asArray, toString } from '#lib/utils/misc.js';
import { pickProperty, first } from '#lib/utils/xl.server.js';
import { bestImage, toSecure } from '#lib/utils/auxd.server.js';
import { getSortedInstances } from '#lib/utils/getSortedInstances.server.js';
import {
	getBibIdsByInstanceId,
	getHoldersByType,
	getHoldingLibraries,
	getHoldingsByInstanceId,
	getHoldingsByType
} from '#lib/utils/holdings.server.js';
import getTypeLike, { getTypeForIcon, toTypes } from '#lib/utils/getTypeLike.server.js';
import { centerOnWork } from '#lib/utils/centerOnWork.server.js';
import { getRelations } from '#lib/utils/relations.server.js';
import {
	appendMyLibrariesParam,
	asSearchResultItem,
	displayMappings
} from '#lib/utils/search.server.js';
import { getRefinedOrgs } from '#lib/utils/getRefinedOrgs.server.js';
import { getEodAvailable } from '#lib/utils/getEodAvailable.server.js';
import { getSearchResults } from '#lib/remotes/searchResult.remote.js';
import { SearchResultsSchema } from '#lib/schemas/searchResult.js';
import { copyMediaLinksToWork } from '#lib/utils/copyMediaLinksToWork.server.js';
import { getLibraryIdsFromMapping } from '#lib/utils/getLibraryIdsFromMapping.js';
import { isResourceNode } from '#lib/utils/resourceData.js';

export const load = async ({ params, locals, fetch, url }) => {
	const displayUtil = locals.display;
	const vocabUtil = locals.vocab;
	const locale = getSupportedLocale(params?.lang);
	const translate = await getTranslator(locale);

	const subsetMapping = locals?.subsetMapping;
	const subsetLibraries = getLibraryIdsFromMapping([subsetMapping]) || undefined;
	const myLibraries = locals.userSettings?.myLibraries;

	let resourceId: null | string = null;
	const subsetFilter = url.searchParams.get('_r');
	const _q = url.searchParams.get('_q');

	// ":" is valid in path segments and required by the backend for certain resources
	// (e.g. swepub:oai:...)
	const resourcePath = params.resource
		.split('/')
		.map((s) => encodeURIComponent(s).replaceAll('%3A', ':'))
		.join('/');
	const resourceRes = await fetch(`${API_URL}/${resourcePath}?framed=true&_findBlank=true`, {
		headers: { Accept: 'application/ld+json' }
	});

	if (resourceRes.status === 404) {
		throw error(resourceRes.status, 'Not found');
	}

	if (!resourceRes.ok) {
		let apiError: ApiError | undefined;
		try {
			apiError = (await resourceRes.json()) as ApiError;
		} catch (e) {
			console.warn(e);
		}
		throw error(
			apiError?.status_code || resourceRes.status,
			apiError?.message || resourceRes.statusText,
			{
				...(apiError?.error_id && { errorId: apiError.error_id })
			}
		);
	}

	const resource = await resourceRes.json();

	if (!resource?.mainEntity) {
		throw error(404, 'Not found');
	}

	const baseClasses = vocabUtil.getBaseClasses(resource.mainEntity[JsonLd.TYPE]);
	const isWork = baseClasses.includes(Bibframe.Work);
	const isInstance = baseClasses.includes(Bibframe.Instance);

	let workCard: SearchResultItem | null = null;

	if (resource.mainEntity?.['@reverse']?.instanceOf) {
		// work - get card
		workCard = asSearchResultItem({
			items: [{ ...resource.mainEntity }],
			displayUtil,
			vocabUtil,
			locale,
			auxdSecret: AUXD_SECRET,
			myLibraries
		})[0];
	} else if (resource.mainEntity.instanceOf) {
		// instance - fetch work card
		const workId = (resource.mainEntity.instanceOf[JsonLd.ID] || '').split('/').pop();
		if (workId) {
			const workRes = await fetch(`/api/${locale}/${workId}`);
			workCard = await workRes.json();
		}
	}

	const chipStr = displayUtil.lensAndFormat(resource['mainEntity'], LensType.Chip, locale);

	const mainEntity = { ...centerOnWork(resource['mainEntity'] as FramedData) };
	if (isWork) {
		copyMediaLinksToWork(mainEntity);
	}

	resourceId = resource.mainEntity[JsonLd.ID];

	const typeLike = getTypeLike(mainEntity, vocabUtil);
	const t = toTypes(typeLike);
	if (mainEntity['language']) {
		// FIXME: don't do this here
		t.language = mainEntity['language'];
	}
	const types = displayUtil.lensAndFormat(t, LensType.Card, locale);

	if (mainEntity['category']) {
		const category = typeLike.none.filter((c) => first(asArray(c[JsonLd.TYPE])) !== 'ContentType');
		// blank nodes are currently not included in _categoryByCollection, so add them
		category.push(
			...asArray(mainEntity['category'] as FramedData[])
				.filter((c) => !c[JsonLd.ID])
				.filter((c) => !typeLike.none.includes(c))
		);
		if (category.length > 0) {
			mainEntity['category'] = category;
		} else {
			delete mainEntity['category'];
		}

		delete mainEntity['language'];
	}

	const _instances = mainEntity?.[JsonLd.REVERSE]?.instanceOf || [];

	if (_instances.length == 1 && typeLike.select.length > 0) {
		_instances[0]['_select'] = typeLike.select;
	}

	const isWorkSingleInstance = _instances.length == 1;

	const headingThing = isWorkSingleInstance
		? (mainEntity[JsonLd.REVERSE]['instanceOf'][0] as FramedData)
		: mainEntity;

	const workTitle = isWorkSingleInstance
		? displayUtil.lensAndFormat(mainEntity, LxlLens.CardHeading, locale)
		: undefined;

	let heading = displayUtil.lensAndFormat(headingThing, LxlLens.PageHeading, locale);

	// TODO: this is a fallback for swepub where there is only titles on works, not instances
	// TODO: add support for property paths in lenses
	if (isResourceNode(heading) && heading[Fmt.DISPLAY].length === 0) {
		heading = displayUtil.lensAndFormat(mainEntity, LxlLens.CardHeading, locale);
	}

	const hasWorkTitle = isWorkSingleInstance && toString(heading) !== toString(workTitle);

	const headingExtra = displayUtil.lensAndFormat(mainEntity, LensType.WebCardHeaderExtra, locale);
	const overview = [
		displayUtil.lensAndFormat(mainEntity, LensType.WebOverview, locale),
		...(_instances.length === 1
			? [displayUtil.lensAndFormat(_instances[0], LensType.WebOverview, locale)]
			: [])
	];
	const token = displayUtil.lensAndFormat(mainEntity, LensType.WebToken, locale);

	// TODO ...
	const _isWorkOrBibliography =
		vocabUtil.getType(mainEntity) == 'Work' ||
		vocabUtil.getType(mainEntity) == 'Bibliography' ||
		vocabUtil.isSubClassOf(vocabUtil.getType(mainEntity), 'Work');
	const overviewLens = _isWorkOrBibliography ? LensType.WebOverview2 : LxlLens.PageOverView;
	const overview2 = [
		displayUtil.lensAndFormat(mainEntity, overviewLens, locale),
		...(_instances?.length === 1
			? [displayUtil.lensAndFormat(_instances[0], overviewLens, locale)]
			: [])
	];

	const overviewFooter = {};

	const details = [
		displayUtil.lensAndFormat(mainEntity, LensType.WebDetails, locale),
		...(_instances.length === 1
			? [displayUtil.lensAndFormat(_instances[0], LensType.WebDetails, locale)]
			: []),
		displayUtil.lensAndFormat(resource, LensType.WebDetails, locale) // record
	];

	let searchResult: ResourceSearchResult | undefined;
	let instances: SearchResultItem[] = [];

	let itemInformation: {
		heldBy: DisplayDecorated;
		items: DisplayDecorated[];
	}[] = [];

	if (mainEntity?.[JsonLd.REVERSE]?.instanceOf?.length > 0) {
		const sortedInstances = getSortedInstances(mainEntity?.[JsonLd.REVERSE]?.instanceOf);

		sortedInstances.forEach(
			(i) =>
				(i[Bibframe.instanceOf] = {
					[JsonLd.TYPE]: mainEntity[JsonLd.TYPE],
					_categoryByCollection: mainEntity._categoryByCollection
				})
		);
		instances = asSearchResultItem({
			items: sortedInstances,
			displayUtil,
			vocabUtil,
			locale,
			auxdSecret: AUXD_SECRET,
			myLibraries,
			subsetLibraries
		});

		if (!isWork && sortedInstances.length === 1) {
			const items = sortedInstances[0]?.[JsonLd.REVERSE]?.itemOf ?? [];
			items.forEach((item: HoldingItem) => {
				const _item = { ...item };
				const component = _item?.hasComponent;
				delete _item.hasComponent;
				const allItems = component?.length ? [...component, _item] : [_item];

				itemInformation.push({
					heldBy: displayUtil.lensAndFormat(item?.heldBy, LensType.Chip, locale),
					items: allItems
						.map((i) => displayUtil.lensAndFormat(i, LensType.WebDetails, locale))
						.filter((i) => i[Fmt.DISPLAY]?.length)
				});
			});
		}
	}

	itemInformation = itemInformation.filter((i) => i.items.length);

	const creations = [mainEntity].concat(mainEntity?.['@reverse']?.instanceOf || []);
	const summary = creations
		.filter((c: FramedData) => c[Bibframe.summary])
		.map((c: FramedData) => ({
			[JsonLd.TYPE]: c[JsonLd.TYPE],
			...(creations.length > 2 ? { [Bibframe.publication]: c[Bibframe.publication] } : {}),
			[Bibframe.summary]: c[Bibframe.summary]
		})) // FIXME Don't use SearchCard lens - support ad-hoc lenses?
		.map((c: FramedData) => displayUtil.lensAndFormat(c, LensType.SearchCard, locale));

	const resourceTableOfContents = creations
		.filter((c: FramedData) => c[Bibframe.tableOfContents])

		.map((c: FramedData) => ({
			[JsonLd.TYPE]: c[JsonLd.TYPE],
			...(creations.length > 2 ? { [Bibframe.publication]: c[Bibframe.publication] } : {}),
			[Bibframe.tableOfContents]: c[Bibframe.tableOfContents]
		})) // FIXME Don't use SearchCard lens - support ad-hoc lenses?
		.map((c: FramedData) => displayUtil.lensAndFormat(c, LensType.SearchCard, locale));

	// Search for instances that matches query
	if ((subsetFilter && subsetFilter !== '*') || (_q && _q !== '*') || locals.site) {
		const searchParams = appendMyLibrariesParam(
			new URLSearchParams({
				_o: resourceId || '',
				_p: 'instanceOf',
				_q: _q || '',
				...(subsetFilter && { _r: subsetFilter }),
				_limit: '150',
				_spell: 'false',
				_stats: 'false',
				_site: locals.site?.searchSite || ''
			}),
			myLibraries
		);

		const res = await fetch(`${API_URL}/find.jsonld?${searchParams.toString()}`);

		if (res.ok) {
			const data = (await res.json()) as PartialCollectionView;
			searchResult = {
				items: data.items.map((item) => (item['@id'] as string).replace('#it', '')),
				mapping: displayMappings(data, locals.display, locale, translate, url.pathname)
			};
		}
	}

	const relations: Relation[] | null = await getRelations(
		resourceId,
		vocabUtil,
		locale,
		subsetFilter,
		locals.site?.searchSite
	);

	/** TODO: Better error handling while fetching relations previews */
	const relationsPreviews = await Promise.all(
		(relations || []).map(async (relation) => {
			const url = new URL(relation.previewUrl);
			const params = Object.fromEntries(url.searchParams);
			params.lang = locale;
			params.url = url.href;

			params.imageSize = Width.MEDIUM.toString();

			if (v.is(SearchResultsSchema, params)) {
				const preview = await getSearchResults(params);
				return preview;
			}
		})
	);
	const relationsPreviewsByQualifierKey = (relations || []).reduce(
		(acc, currentRelation, relationIndex) => {
			return {
				...acc,
				[currentRelation.qualifierKey]: relationsPreviews?.[relationIndex]?.items
			};
		},
		{}
	);

	const tableOfContents: TableOfContentsItem[] = [
		...(summary.length ? [{ id: 'summary', label: translate('resource.summary') }] : []),

		...(instances?.length > 1 ? [{ id: 'editions', label: translate('resource.editions') }] : []),

		...(relations?.length
			? [
					{
						id: 'relations',
						label: translate('resource.relations'),
						children: relations.map((relationItem) => ({
							id: `relations-${relationItem.qualifierKey}`, // all ids should  be prefixed in +page.svelte
							label: relationItem.label
						}))
					}
				]
			: []),
		...(resourceTableOfContents.length
			? [
					{
						id: 'resourceTableOfContents',
						label: translate('resource.tableOfContents')
					}
				]
			: []),

		...(details.length && details.some((d) => d[Fmt.DISPLAY] && d[Fmt.DISPLAY].length > 0)
			? [{ id: 'details', label: translate('resource.details') }]
			: [])
	];

	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	const [_, overviewWithoutHasInstance] = pickProperty(overview[0], ['hasInstance']);

	const image = toSecure(bestImage(mainEntity, locale), AUXD_SECRET);
	const holdingsByType = getHoldingsByType(mainEntity);
	const byType = getHoldersByType(holdingsByType);

	const holdings: HoldingsData = {
		byInstanceId: getHoldingsByInstanceId(mainEntity, displayUtil, locale),
		byType,
		bibIdData: getBibIdsByInstanceId(mainEntity, displayUtil, resource, locale),
		holdingLibraries: getHoldingLibraries(byType),
		eodAvailable: null
	};

	const controlNumber = resource['controlNumber'] as string;
	holdings.eodAvailable = getEodAvailable(_instances, holdings.holdingLibraries, controlNumber);

	const refinedOrgs = getRefinedOrgs(myLibraries, [subsetMapping, searchResult?.mapping]);

	return {
		uri: resourceId,
		recordUri: resource[JsonLd.ID] as string,
		controlNumber,
		type: mainEntity[JsonLd.TYPE] as string,
		typeForIcon: getTypeForIcon(typeLike), // FIXME
		title: toString(chipStr),
		relations,
		relationsPreviewsByQualifierKey,
		instances,
		decoratedData: {
			headingTop: types,
			heading,
			headingExtra,
			...(hasWorkTitle && { _workTitle2: workTitle }),
			overview,
			overview2,
			overviewFooter,
			summary,
			resourceTableOfContents,
			details,
			token,
			itemInformation
		},
		searchResult,
		holdings,
		image,
		tableOfContents,
		workCard,
		refinedOrgs,
		isWork,
		selectable: isWork || isInstance
	};
};
