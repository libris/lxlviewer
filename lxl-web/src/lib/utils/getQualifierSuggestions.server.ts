import { type LocaleCode, otherLocales } from '#lib/i18n/locales.js';
import { type DisplayUtil, VocabUtil } from '#lib/utils/xl.server.js';
import { asArray, toString } from '#lib/utils/misc.js';
import { type Data, type FramedData, JsonLd, LensType, Platform } from '#lib/types/xl.js';
import { type QualifierSuggestion2, QualifierSuggestionShowIn } from '#lib/types/search.js';
import type { FiltersConfig } from '#lib/types/site.js';
import { getUriSlug } from '#lib/utils/http.js';

/**
 * Filters to suggest in the search box, in order: featured, boosted, then the rest alphabetically.
 *
 * If `config.onlySuggestFromHelp` is set, only filters listed in the `config.help` groups (plus any
 * featured/boosted filters) are suggested, otherwise all `:searchfilter` properties in vocab.
 */
export function getQualifierSuggestions(
	locale: LocaleCode,
	vocab: VocabUtil,
	display: DisplayUtil,
	config: FiltersConfig
): QualifierSuggestion2[] {
	const compare = new Intl.Collator(locale).compare;
	const { candidates, featured, boosted } = resolveSuggestedFilters(vocab, config);

	const order = new Map([...featured, ...boosted].map((id, index) => [id, index]));
	const showIn = (id: string) =>
		featured.includes(id)
			? QualifierSuggestionShowIn.featured
			: boosted.includes(id)
				? QualifierSuggestionShowIn.boosted
				: QualifierSuggestionShowIn.reference;

	return candidates
		.map((def) => mapSearchFilterDefinition(def, locale, vocab, display, compare, showIn))
		.filter((p) => p !== null)
		.sort((a, b) => {
			const aIx = order.get(a.id);
			const bIx = order.get(b.id);
			if (aIx !== undefined && bIx !== undefined) {
				return aIx - bIx;
			}
			if (aIx !== undefined) {
				return -1;
			}
			if (bIx !== undefined) {
				return 1;
			}
			return compare(a.suggestion.label, b.suggestion.label);
		})
		.map((p) => p.suggestion);
}

/**
 * Groups of filters (PartialCollectionView) defined by `config.help`, with `config.exclude` removed.
 */
export function getHelpFilterGroups(vocab: VocabUtil, config: FiltersConfig): Data[] {
	const groups = getRawHelpFilterGroups(vocab, config.help);
	const exclude = new Set(
		resolveRefs(config.exclude, vocab, getSlugPool(vocab, getFilterIds(groups)), false)
	);

	return groups.map((group) => ({
		...group,
		items: {
			[JsonLd.LIST]: getGroupItems(group).filter((f) => !exclude.has(f[JsonLd.ID] as string))
		}
	}));
}

function getRawHelpFilterGroups(vocab: VocabUtil, help: string | undefined): Data[] {
	if (!help) {
		return [];
	}
	const helpDef = vocab.getDefinition(help);
	if (!helpDef || !helpDef[JsonLd.ID]) {
		console.warn(`Filter help definition not found: ${help}`);
		return [];
	}
	return asArray<unknown>((helpDef.items as Data | undefined)?.[JsonLd.LIST]) as Data[];
}

function getGroupItems(group: Data): Data[] {
	return asArray<unknown>((group.items as Data | undefined)?.[JsonLd.LIST]) as Data[];
}

function getFilterIds(groups: Data[]): string[] {
	return [...new Set(groups.flatMap(getGroupItems).map((f) => f[JsonLd.ID] as string))];
}

/** Filters that slugs are resolved against. Filters on the help page need not be :searchfilter. */
function getSlugPool(vocab: VocabUtil, helpIds: string[]): FramedData[] {
	return [
		...vocab.getPropertiesByCategory(Platform.searchfilter),
		...helpIds.map((id) => vocab.getDefinition(id))
	];
}

function resolveSuggestedFilters(vocab: VocabUtil, config: FiltersConfig) {
	const searchFilters = vocab.getPropertiesByCategory(Platform.searchfilter);
	const helpIds = getFilterIds(getRawHelpFilterGroups(vocab, config.help));
	const slugPool = getSlugPool(vocab, helpIds);

	const featured = resolveRefs(config.featured, vocab, slugPool);
	const boosted = resolveRefs(config.boosted, vocab, slugPool);
	const exclude = new Set(resolveRefs(config.exclude, vocab, slugPool));

	let candidateIds: string[];
	if (config.onlySuggestFromHelp) {
		const notInHelp = [...featured, ...boosted].filter((id) => !helpIds.includes(id));
		if (notInHelp.length) {
			console.warn(
				`Featured/boosted filters not in ${config.help} (suggesting anyway): ${notInHelp.join(', ')}`
			);
		}
		candidateIds = [...new Set([...helpIds, ...featured, ...boosted])];
	} else {
		candidateIds = [
			...new Set([...searchFilters.map((d) => d[JsonLd.ID] as string), ...featured, ...boosted])
		];
	}

	const candidates = candidateIds
		.filter((id) => !exclude.has(id))
		.map((id) => vocab.getDefinition(id))
		.filter((def) => def && def[JsonLd.ID]);

	return {
		candidates,
		featured: featured.filter((id) => !exclude.has(id)),
		boosted: boosted.filter((id) => !exclude.has(id))
	};
}

/**
 * Resolve filter references to full IRIs.
 * A reference is a full IRI ("https://id.kb.se/term/swepub/funder"), a compact IRI ("swepub:funder")
 * or a slug ("contributor", matched against search filters and help filters, then vocab terms).
 */
function resolveRefs(
	refs: string[] | undefined,
	vocab: VocabUtil,
	slugPool: FramedData[],
	warn = true
): string[] {
	return (refs || [])
		.map((ref) => {
			const id = resolveRef(ref, vocab, slugPool);
			if (!id && warn) {
				console.warn(`Could not resolve filter: ${ref}`);
			}
			return id;
		})
		.filter((id): id is string => !!id);
}

function resolveRef(ref: string, vocab: VocabUtil, slugPool: FramedData[]): string | undefined {
	if (ref.includes('://')) {
		return ref;
	}
	if (ref.includes(':')) {
		const iri = expandCompactIri(ref, vocab.context);
		// getDefinition falls back on fuzzy matching, so require an exact match
		return iri && vocab.getDefinition(iri)?.[JsonLd.ID] === iri ? iri : undefined;
	}
	const bySlug = slugPool.find(
		(def) => def?.[JsonLd.ID] && getUriSlug(def[JsonLd.ID] as string) === ref
	);
	if (bySlug) {
		return bySlug[JsonLd.ID] as string;
	}
	return (vocab.getDefinition(ref)?.[JsonLd.ID] as string | undefined) || undefined;
}

/** Unlike lxljs convertToBaseUri, returns undefined for prefixes not in context */
function expandCompactIri(ref: string, context: unknown): string | undefined {
	const [prefix, ...rest] = ref.split(':');
	for (const ctx of asArray<unknown>(context) as Record<string, unknown>[]) {
		const ns = ctx?.[prefix];
		const base = typeof ns === 'string' ? ns : (ns as Data | undefined)?.[JsonLd.ID];
		if (typeof base === 'string') {
			return base + rest.join(':');
		}
	}
	return undefined;
}

/**
 * Key used for the filter in queries. Usually the slug, e.g. "contributor" for ls:contributor.
 * Terms (e.g. https://id.kb.se/term/swepub/contentType) use the compact IRI: "swepub:contentType".
 */
export function getFilterKey(id: string, vocab: VocabUtil): string {
	const slug = getUriSlug(id) as string;
	if (!slug.includes('/')) {
		return slug;
	}
	// fallback if prefix is missing in context: term/<scheme>/<name> -> <scheme>:<name>
	return compactIri(id, vocab.context) ?? slug.replace('/', ':');
}

function compactIri(id: string, context: unknown): string | undefined {
	let best: { prefix: string; base: string } | undefined;
	for (const ctx of asArray<unknown>(context) as Record<string, unknown>[]) {
		for (const [prefix, ns] of Object.entries(ctx ?? {})) {
			const base = typeof ns === 'string' ? ns : (ns as Data | undefined)?.[JsonLd.ID];
			if (
				!prefix.startsWith('@') &&
				!prefix.includes(':') &&
				typeof base === 'string' &&
				/[/#]$/.test(base) &&
				id.startsWith(base) &&
				!id.slice(base.length).includes('/') &&
				(!best || base.length > best.base.length)
			) {
				best = { prefix, base };
			}
		}
	}
	return best ? `${best.prefix}:${id.slice(best.base.length)}` : undefined;
}

function mapSearchFilterDefinition(
	def: FramedData,
	locale: LocaleCode,
	vocab: VocabUtil,
	display: DisplayUtil,
	compare: (x: string, y: string) => number,
	showIn: (id: string) => QualifierSuggestionShowIn
): { id: string; suggestion: QualifierSuggestion2 } | null {
	try {
		const otherLangLabels = otherLocales(locale).map((l) =>
			toString(display.lensAndFormat(def, LensType.Chip, l))
		);
		const id = def[JsonLd.ID] as string;
		const key = getFilterKey(id, vocab);

		return {
			id,
			suggestion: {
				key: key,
				label: toString(display.lensAndFormat(def, LensType.Chip, locale)),
				queryCodes: ((asArray(def['librisQueryCode']) || []) as string[]).sort((a, b) =>
					compare(a, b)
				),
				altLabels: otherLangLabels,
				showIn: showIn(id)
			}
		};
	} catch (error) {
		console.warn('Error mapping filter definition', error);
		return null;
	}
}
