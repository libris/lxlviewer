import type { availableFormats } from '#lib/utils/citation.js';
import type { ApiError } from './api';

// full CSL-JSON schema, see
// https://github.com/citation-style-language/schema/blob/master/schemas/input/csl-data.json
interface CSLDate {
	'date-parts': number[][];
	literal?: string;
	raw?: string;
}

export interface CSLName {
	family: string;
	given?: string;
	literal?: string;
	suffix?: string;
	commaSuffix?: boolean;
	droppingParticle?: string;
	nonDroppingParticle?: string;
	staticOrdering?: boolean;
	multi?: {
		family: { en: string; [key: string]: string };
		given?: { en: string; [key: string]: string };
	};
}

export type CSLType =
	| 'book'
	| 'chapter'
	| 'article'
	| 'article-journal'
	| 'article-magazine'
	| 'article-newspaper'
	| 'entry-encyclopedia'
	| 'paper-conference'
	| 'speech'
	| 'report'
	| 'patent'
	| 'dataset'
	| 'thesis'
	| 'periodical'
	| 'map'
	| 'software'
	| 'musical_score'
	| 'graphic'
	| 'motion_picture'
	| 'broadcast'
	| 'document'
	| 'collection';

export interface CSLRoles {
	author?: CSLName[];
	composer?: CSLName[];
	director?: CSLName[];
	editor?: CSLName[];
	interviewer?: CSLName[];
	illustrator?: CSLName[];
	translator?: CSLName[];
	producer?: CSLName[];
	narrator?: CSLName[];
	performer?: CSLName[];
	compiler?: CSLName[];
	curator?: CSLName[];
}

export interface CSLJSON extends CSLRoles {
	type: CSLType;
	id: string;
	language?: string;
	shortTitle?: string;
	issued?: CSLDate;
	abstract?: string;
	'container-title'?: string;
	'collection-title'?: string;
	'collection-number'?: string | number;
	'event-title'?: string;
	DOI?: string;
	edition?: string | number;
	ISBN?: string;
	ISSN?: string;
	issue?: string | number;
	keyword?: string;
	number?: string | number;
	'number-of-pages'?: string | number;
	page?: string;
	publisher?: string;
	'publisher-place'?: string;
	title?: string;
	URL?: string;
	volume?: string | number;
}

export type CitationFormat = {
	fileFormat?: string;
	fullName?: string;
	key: AvailableCitationFormat;
	name: string;
};

export interface CitationData extends CitationFormat {
	citation: string;
}

export interface CitationDataWithError {
	data: CitationData[] | undefined;
	error: ApiError | undefined;
}

export type AvailableCitationFormat = keyof typeof availableFormats;
