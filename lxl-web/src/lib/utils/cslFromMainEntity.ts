import jmespath from 'jmespath';
import type { CSLJSON, CSLName, CSLRoles, CSLType } from '#lib/types/citation.js';
import { JsonLd, type FramedData } from '#lib/types/xl.js';
import getTypeLike, { slug, type TypeLike } from './getTypeLike.server';
import type { VocabUtil } from './xl.server';

const CSL_KBV_MAPPING: Partial<Record<keyof CSLJSON, string>> = {
	id: `"@id"`,
	type: `instanceOf."@type"`,
	title: `hasTitle[0].computedLabel`,
	shortTitle: `hasTitle[0].mainTitle`,
	'container-title': `join(', ', isPartOf[].hasTitle[0].computedLabel)`,
	publisher: `join(', ', [
    publication[].agent.computedLabel[],
    publication[].hasPart[].agent.computedLabel[]
  ][])`,
	'publisher-place': `join(', ', [
    publication[].place[].computedLabel[],
    publication[].hasPart[].place[].computedLabel[]
  ][])`,
	issued: `{"date-parts": [[ (publication[0].year || '') ]] }`,
	'number-of-pages': `join(', ', extent[].computedLabel)`,
	edition: `editionStatement`,
	language: `join(', ', instanceOf.language[].computedLabel)`,
	DOI: `join(', ', identifiedBy[?"@type"=='DOI'].value)`,
	ISBN: `join(', ', identifiedBy[?"@type"=='ISBN'].value)`,
	ISSN: `join(', ', identifiedBy[?"@type"=='ISSN'].value)`,
	URL: `join(', ', associatedMedia[*].uri[])`,
	abstract: `join(', ', summary[].computedLabel)`,
	keyword: `join(', ', instanceOf.subject[].computedLabel)`,
	issue: `part`,
	volume: `join(', ', [?"@type"=='Serial'].part[?"@type"=='Monograph'].mainEntity.hasTitle[].hasPart[].partNumber)`
};

// same as in @citation-js/plugin-ris/lib/converters.js
const DOI_REGEX = /10(?:\.[0-9]{4,})?\/[^\s]*[^\s.,]/;

interface Contribution {
	'@type'?: string;
	role?: { '@id'?: string }[];
	agent?: Agent | Agent[];
}

interface Agent {
	familyName?: string;
	givenName?: string;
	name?: string;
	'marc:numeration'?: string;
	'marc:titlesAndOtherWordsAssociatedWithAName'?: string[];
	computedLabel: string;
}

export function cslFromMainEntity(mainEntity: FramedData, vocabUtil: VocabUtil): CSLJSON[] {
	let result: Partial<CSLJSON> = {};

	// for each mapping field, try to get the data
	for (const [key, expr] of Object.entries(CSL_KBV_MAPPING) as [keyof CSLJSON, string][]) {
		try {
			const value = jmespath.search(mainEntity, expr);
			if (value) {
				result[key] = value;
			}
		} catch {
			continue;
		}
	}

	// for each contributor, assign a role
	const contribution =
		mainEntity?.instanceOf?.contribution || (mainEntity?.contribution as Contribution[]);
	const swepubType = getSwepubCslType(mainEntity);
	const contributors = mapContribution(contribution, !!swepubType);
	result = { ...result, ...contributors };

	if (swepubType) {
		result.type = swepubType;
		applySwepub(result, mainEntity);
	} else {
		result.type = getCslType(mainEntity, vocabUtil);
	}

	if (result.DOI) {
		const doi = validDois(result.DOI);
		if (doi) {
			result.DOI = doi;
		} else {
			delete result.DOI;
		}
	}

	return [result as CSLJSON];
}

// returns bare DOIs, e.g. 'https://doi.org/10.1002/jcb.20717' -> '10.1002/jcb.20717'
function validDois(value: string): string {
	return value
		.split(', ')
		.map((doi) => doi.match(DOI_REGEX)?.[0])
		.filter((doi): doi is string => !!doi)
		.join(', ');
}

const SWEPUB_OUTPUT_TYPE = 'https://id.kb.se/term/swepub/output/';

// see https://github.com/libris/definitions/blob/develop/source/swepub/output-types.ttl
const SWEPUB_CSL_TYPES: Record<string, CSLType> = {
	'publication/journal-article': 'article-journal',
	'publication/review-article': 'article-journal',
	'publication/editorial-letter': 'article-journal',
	// no reviewed-title in swepub, 'review-book' makes styles repeat the title as "[Review of <title>]"
	'publication/book-review': 'article-journal',
	'publication/magazine-article': 'article-magazine',
	'publication/newspaper-article': 'article-newspaper',
	'publication/book': 'book',
	'publication/edited-book': 'book',
	'publication/critical-edition': 'book',
	'publication/book-chapter': 'chapter',
	'publication/foreword-afterword': 'chapter',
	'publication/report-chapter': 'chapter',
	'publication/encyclopedia-entry': 'entry-encyclopedia',
	'publication/doctoral-thesis': 'thesis',
	'publication/licentiate-thesis': 'thesis',
	'publication/report': 'report',
	'publication/working-paper': 'report',
	'publication/preprint': 'article',
	'publication/journal-issue': 'periodical',
	'publication/other': 'document',
	'conference/paper': 'paper-conference',
	'conference/proceeding': 'book',
	'conference/poster': 'speech',
	'conference/other': 'paper-conference',
	'artistic-work/artistic-thesis': 'thesis',
	'artistic-work/original-creative-work': 'document',
	'intellectual-property/patent': 'patent',
	'intellectual-property/other': 'document',
	'other/data-set': 'dataset',
	'other/software': 'software'
};

function getSwepubCslType(mainEntity: FramedData): CSLType | undefined {
	const work = mainEntity?.instanceOf as { category?: FramedData | FramedData[] } | undefined;
	const outputTypes = asArray(work?.category)
		.map((c) => c?.[JsonLd.ID])
		.filter((id): id is string => typeof id === 'string' && id.startsWith(SWEPUB_OUTPUT_TYPE))
		.map((id) => id.slice(SWEPUB_OUTPUT_TYPE.length));

	if (outputTypes.length === 0) {
		return undefined;
	}
	// e.g. publication/book + artistic-work -> book
	return outputTypes.map((t) => SWEPUB_CSL_TYPES[t]).find(Boolean) || 'document';
}

interface SwepubTitle {
	computedLabel?: string;
	mainTitle?: string;
	subtitle?: string;
	partNumber?: string;
}

interface SwepubHost {
	category?: { '@id'?: string }[];
	hasTitle?: SwepubTitle[];
	identifiedBy?: { '@type'?: string; value?: string }[];
	volumeNumber?: string;
	issueNumber?: string;
	articleNumber?: string;
	_pages?: string;
	seriesMembership?: SwepubSeriesMembership[];
}

interface SwepubSeriesMembership {
	inSeries?: { hasTitle?: SwepubTitle[]; volumeNumber?: string };
}

interface SwepubPublication {
	'@type'?: string;
	date?: string;
	year?: string;
	place?: { computedLabel?: string; label?: string } | { computedLabel?: string; label?: string }[];
}

const SWEPUB_EVENT = 'https://id.kb.se/term/swepub/event';

// Swepub records (see swepub-redux mods_to_xjsonld.xsl) keep enumeration and
// pages of the host publication in isPartOf, and the publication date in publication[].date
function applySwepub(result: Partial<CSLJSON>, mainEntity: FramedData) {
	const isPartOf = asArray(mainEntity?.isPartOf) as SwepubHost[];
	// isPartOf with a category is a project, initiative or event - not a host publication
	const hosts = isPartOf.filter((h) => !h.category?.length && titleOf(h.hasTitle));
	// Some records have more than one host (often the same journal twice, or series + proceedings),
	// prefer the one with enumeration/pages
	const host =
		hosts.find((h) => h.volumeNumber || h.issueNumber || h._pages || h.articleNumber) || hosts[0];

	setOrDelete(result, 'container-title', titleOf(host?.hasTitle, true));
	// 'part' is a free-text summary of volume, issue and pages in swepub, not an issue number
	setOrDelete(result, 'volume', host?.volumeNumber);
	setOrDelete(result, 'issue', host?.issueNumber);
	setOrDelete(result, 'page', host?._pages);
	setOrDelete(result, 'number', host?.articleNumber);

	const hostIds = asArray(host?.identifiedBy);
	if (!result.ISSN) {
		setOrDelete(result, 'ISSN', identifierValues(hostIds, 'ISSN'));
	}
	if (!result.ISBN) {
		setOrDelete(result, 'ISBN', identifierValues(hostIds, 'ISBN'));
	}

	const event = isPartOf.find((h) => h.category?.some((c) => c['@id'] === SWEPUB_EVENT));
	setOrDelete(result, 'event-title', titleOf(event?.hasTitle, true));

	// series of the publication itself, or of its host (e.g. a chapter in a book in a series)
	const series = [
		...asArray(mainEntity?.seriesMembership as SwepubSeriesMembership[] | undefined),
		...asArray(host?.seriesMembership)
	].find((s) => titleOf(s.inSeries?.hasTitle));
	setOrDelete(result, 'collection-title', titleOf(series?.inSeries?.hasTitle));
	setOrDelete(
		result,
		'collection-number',
		series?.inSeries?.hasTitle?.[0]?.partNumber || series?.inSeries?.volumeNumber
	);

	const publications = asArray(mainEntity?.publication) as SwepubPublication[];
	const publication =
		publications.find((p) => p['@type'] === 'Publication' && (p.date || p.year)) ||
		publications.find((p) => p.date || p.year);
	setOrDelete(result, 'issued', cslDate(publication?.date || publication?.year));

	if (!result['publisher-place']) {
		const places = publications
			.flatMap((p) => asArray(p.place))
			.map((p) => p?.computedLabel || p?.label)
			.filter(Boolean)
			.join(', ');
		setOrDelete(result, 'publisher-place', places);
	}
}

// mainTitle (+ subtitle), ignoring partNumber which computedLabel may include
function titleOf(titles: SwepubTitle[] | undefined, preferComputed = false): string | undefined {
	const title = titles?.[0];
	if (!title) {
		return undefined;
	}
	if (preferComputed && title.computedLabel?.trim()) {
		return title.computedLabel.trim();
	}
	const main = title.mainTitle?.trim();
	const sub = title.subtitle?.trim();
	return main && sub ? `${main} : ${sub}` : main || undefined;
}

function identifierValues(ids: { '@type'?: string; value?: string }[], type: string): string {
	return [...new Set(ids.filter((i) => i?.['@type'] === type && i.value).map((i) => i.value))].join(
		', '
	);
}

// '2017-08-25' -> { 'date-parts': [[2017, 8, 25]] }
function cslDate(date: string | undefined): CSLJSON['issued'] | undefined {
	const match = date?.trim().match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/);
	if (!match) {
		return undefined;
	}
	return { 'date-parts': [match.slice(1).filter(Boolean).map(Number)] };
}

function setOrDelete<K extends keyof CSLJSON>(
	result: Partial<CSLJSON>,
	key: K,
	value: CSLJSON[K] | undefined
) {
	if (value) {
		result[key] = value;
	} else {
		delete result[key];
	}
}

function asArray<T>(value: T | T[] | undefined | null): T[] {
	if (value === undefined || value === null) {
		return [];
	}
	return Array.isArray(value) ? value : [value];
}

function mapContribution(contribution: Contribution[], swepub = false): Partial<CSLJSON> {
	if (swepub) {
		return mapSwepubContribution(contribution);
	}
	const result: Partial<CSLJSON> = {};

	if (contribution && Array.isArray(contribution)) {
		for (const contributor of contribution) {
			const name = getName(contributor.agent);
			if (!name) {
				continue;
			}
			const role = cslRole(contributor.role?.[0]?.['@id']);
			if (role) {
				addContributor(result, role, name);
			} else if (isFallbackType(contributor)) {
				addContributor(result, 'author', name);
			}
		}
	}
	return result;
}

// Roles that never make an agent the creator to cite
const SWEPUB_NON_CREATOR_ROLES = ['funder', 'publisher', 'originator', 'thesisAdvisor', 'opponent'];

// Swepub contributions carry many roles without a CSL equivalent. Use the first role that
// maps to CSL, and role-less contributions as authors. If that gives neither author nor editor
// (e.g. artistic works with only choreographer, dancer, researcher...), cite all contributors
// except those with non-creator roles (funder, publisher...) as authors.
function mapSwepubContribution(contribution: Contribution[]): Partial<CSLJSON> {
	const result: Partial<CSLJSON> = {};
	const unmapped: CSLName[] = [];

	for (const contributor of asArray(contribution)) {
		const name = getName(contributor.agent);
		if (!name) {
			continue;
		}
		const roles = asArray(contributor.role).map((r) =>
			r?.['@id']?.replace('https://id.kb.se/relator/', '')
		);
		const role = roles.map(cslRole).find(Boolean);
		if (role) {
			addContributor(result, role, name);
		} else if (roles.length === 0) {
			addContributor(result, 'author', name);
		} else if (!roles.some((r) => r && SWEPUB_NON_CREATOR_ROLES.includes(r))) {
			unmapped.push(...name);
		}
	}

	if (!result.author && !result.editor && unmapped.length > 0) {
		result.author = unmapped;
	}
	return result;
}

function addContributor(result: Partial<CSLJSON>, role: keyof CSLRoles, names: CSLName[]) {
	if (Array.isArray(result[role])) {
		result[role].push(...names);
	} else {
		result[role] = [...names];
	}
}

function cslRole(roleId: string | undefined): keyof CSLRoles | undefined {
	switch (roleId?.replace('https://id.kb.se/relator/', '')) {
		case 'author':
		case 'creator':
		case 'artist':
			return 'author';
		case 'editor':
			return 'editor';
		case 'composer':
			return 'composer';
		case 'filmDirector':
		case 'director':
			return 'director';
		case 'illustrator':
			return 'illustrator';
		case 'interviewer':
			return 'interviewer';
		case 'translator':
			return 'translator';
		case 'producer':
		case 'filmProducer':
			return 'producer';
		case 'narrator':
			return 'narrator';
		case 'performer':
		case 'musician':
		case 'singer':
			return 'performer';
		case 'compiler':
			return 'compiler';
		case 'curator':
			return 'curator';
		default:
			return undefined;
	}
}

function isFallbackType(contribution: Contribution): boolean {
	return (
		contribution['@type'] === 'PrimaryContribution' || contribution['@type'] === 'Contribution'
	);
}

function getName(agent: Agent | Agent[] | undefined): CSLName[] | null {
	const flattenedAgent = Array.isArray(agent) ? agent[0] : agent;
	if (!flattenedAgent) {
		return null;
	}
	const name: Partial<CSLName> = {};
	if (flattenedAgent.familyName) {
		name.family = flattenedAgent.familyName;
	}
	if (flattenedAgent.givenName) {
		name.given = flattenedAgent.givenName;
	}
	const suffix = getSuffix(flattenedAgent);
	if (flattenedAgent.name) {
		name.literal = `${flattenedAgent.name} ${suffix}`.trim();
	} else if (suffix) {
		name.suffix = suffix;
	}
	if (!name.family && !name.given && !name.literal) {
		if (flattenedAgent.computedLabel) {
			name.literal = flattenedAgent.computedLabel;
		} else {
			return null;
		}
	}
	return [name as CSLName];
}

function getSuffix(agent: Agent): string {
	let result: string[] = [];
	if (agent['marc:numeration']) {
		result = [agent['marc:numeration']];
	}
	if (agent['marc:titlesAndOtherWordsAssociatedWithAName']) {
		result = [...result, ...agent['marc:titlesAndOtherWordsAssociatedWithAName']];
	}
	return result.join(', ');
}

// see https://github.com/citation-style-language/schema/blob/master/schemas/input/csl-data.json
function getCslType(mainEntity: FramedData, vocabUtil: VocabUtil): CSLType {
	const instanceTypes = typeLikeArr(getTypeLike(mainEntity as FramedData, vocabUtil));
	const workTypes = mainEntity?.instanceOf
		? typeLikeArr(getTypeLike(mainEntity?.instanceOf as FramedData, vocabUtil))
		: [];
	const allTypes = [...instanceTypes, ...workTypes];

	allTypes.push(mainEntity?.instanceOf?.[JsonLd.TYPE]);

	if (allTypes.includes('Monograph')) {
		if (allTypes.includes('Text')) {
			if (allTypes.includes('ComponentPart')) {
				return 'article-journal';
			}
			if (allTypes.includes('Thesis')) {
				return 'thesis';
			} else {
				return 'book';
			}
		} else if (allTypes.includes('Ljudb%C3%B6cker')) {
			return 'book';
		} else if (allTypes.includes('Software')) {
			return 'software';
		} else if (allTypes.includes('Music') && allTypes.includes('NotatedMusic')) {
			return 'musical_score';
		} else if (allTypes.includes('StillImage')) {
			return 'graphic';
		} else if (allTypes.includes('MovingImage')) {
			if (allTypes.includes('Tv-program')) {
				return 'broadcast';
			} else return 'motion_picture';
		} else if (allTypes.includes('Cartography')) {
			return 'map';
		}
	} else if (allTypes.includes('Serial') && allTypes.includes('Text')) {
		return 'periodical';
	} else if (allTypes.includes('Collection')) {
		return 'collection';
	}

	// fallback?
	return 'document';
}

function typeLikeArr(typeLike: TypeLike): (string | undefined)[] {
	return Object.values(typeLike)?.flatMap((value) => value.flatMap((v) => slug(v?.[JsonLd.ID])));
}
