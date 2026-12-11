import {
	defaultLocale,
	getSupportedLocale,
	type LocaleCode,
	otherLocales
} from '#lib/i18n/locales.js';
import { markdownToHtml } from '#lib/utils/htmlFromMarkdown.server.js';
import { type Data, type FramedData, JsonLd, LensType } from '#lib/types/xl.js';
import { getFilterKey, getHelpFilterGroups } from '#lib/utils/getQualifierSuggestions.server.js';
import { asArray, toString } from '#lib/utils/misc.js';
import { type DisplayUtil, VocabUtil } from '#lib/utils/xl.server.js';
import type { QualifierDefinition, QualifierDefinitionGroup } from '#lib/types/search.js';
import { getCompactUri } from 'lxljs/string';
import { API_URL } from '$app/env/private';
import { resolveSearchPaths, type SearchPathContext } from './searchPaths.js';
import { getOptionalTranslator, type OptionalTranslateFn } from '#lib/i18n/index.js';

export async function load({ locals, params }) {
	const locale = getSupportedLocale(params?.lang);
	const all = getHelpFilterGroups(locals.vocab, locals.filters);

	const translate = await getOptionalTranslator(locale, locals.site?.configuration?.locales);

	const filterGroups: QualifierDefinitionGroup[] = all.map((group) => ({
		filters: (asArray<unknown>((group.items as Data | undefined)?.[JsonLd.LIST]) as Data[])
			.map((p) => locals.vocab.getDefinition(p[JsonLd.ID] as string))
			.map((p) => mapSearchFilterDefinition(p, locale, locals.vocab, locals.display, translate))
			.filter((p): p is QualifierDefinition => p !== null),
		label: locals.display.getTranslated(group, 'label', locale),
		filterGroupDescription: locals.display.getTranslated(group, 'ls:filterGroupDescription', locale)
	}));
	const siteHelp = locals.site?.configuration?.articles?.helpFilters?.articleBodyByLang;
	const siteHelpMd = siteHelp?.[locale] ?? siteHelp?.[defaultLocale];

	return {
		locale,
		filterGroups: filterGroups,
		overrideHelpHtml: siteHelpMd ? markdownToHtml(siteHelpMd) : null
	};
}

function mapSearchFilterDefinition(
	def: FramedData,
	locale: LocaleCode,
	vocab: VocabUtil,
	display: DisplayUtil,
	translate: OptionalTranslateFn
): QualifierDefinition | null {
	try {
		const otherLangLabels = otherLocales(locale).map((l) =>
			toString(display.lensAndFormat(def, LensType.Chip, l))
		);
		const key = getFilterKey(def[JsonLd.ID] as string, vocab);
		const ctx: SearchPathContext = {
			locale,
			getDefinition: (name) => vocab.getDefinition(name),
			chipLabel: (d) => (d ? toString(display.lensAndFormat(d, LensType.Chip, locale)) : ''),
			compactIri: (iri) => getCompactUri(iri, vocab.context),
			recordUrlBase: API_URL
		};

		// allow for site overrides
		// TODO should these be specified in vocab instead?
		const description =
			translate('ls:filterDescription' + '.' + key) ??
			display.getTranslated(def, 'ls:filterDescription', locale);

		return {
			key: key,
			label: toString(display.lensAndFormat(def, LensType.Chip, locale)),
			queryCodes: (asArray(def['librisQueryCode']) || []) as string[],
			altLabels: otherLangLabels,
			filterDescription: description,
			searchPaths: resolveSearchPaths(def, ctx),
			descriptionRemark: (asArray(display.getTranslated(def, 'ls:descriptionRemark', locale)) ||
				[]) as string[]
		};
	} catch (error) {
		console.warn('Error mapping filter definition', error);
		return null;
	}
}
