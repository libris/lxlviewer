import mainEntity from '#lib/assets/json/test-data/main-entity.json';
import { describe, it, expect } from 'vitest';
import { cslFromMainEntity } from './cslFromMainEntity';
import type { VocabUtil } from './xl.server';
import type { FramedData } from '#lib/types/xl.js';

const vocabUtil = { getDefinition: (a: string) => a as unknown as FramedData } as VocabUtil;

describe('getCslFromMainEntity', () => {
	it('Returns the expected CSL output', async () => {
		expect(cslFromMainEntity(mainEntity, vocabUtil)).toStrictEqual(expected);
	});

	it('Returns the expected CSL output for a Swepub journal article', async () => {
		expect(cslFromMainEntity(swepubArticle as unknown as FramedData, vocabUtil)).toStrictEqual(
			expectedSwepubArticle
		);
	});

	it('Cites other contributors as authors when a Swepub record has no author', async () => {
		const artisticWork = {
			'@id': 'https://swepub.kb.se/bib/swepub:oai:DiVA.org:uniarts-1907',
			hasTitle: title('A dance piece'),
			instanceOf: {
				'@type': 'Monograph',
				category: [{ '@id': 'https://id.kb.se/term/swepub/output/artistic-work' }],
				contribution: [
					person('choreographer', 'Anna', 'Koreograf'),
					{
						...person('dancer', 'Bo', 'Dansare'),
						role: [
							{ '@id': 'https://id.kb.se/relator/dancer' },
							{ '@id': 'https://id.kb.se/relator/choreographer' }
						]
					},
					organization('funder', ['Kulturrådet'])
				]
			},
			publication: [{ '@type': 'Publication', date: '2019' }]
		};
		const [csl] = cslFromMainEntity(artisticWork as unknown as FramedData, vocabUtil);
		expect(csl.type).toBe('document');
		expect(csl.author).toStrictEqual([
			{ family: 'Koreograf', given: 'Anna' },
			{ family: 'Dansare', given: 'Bo' }
		]);
	});

	it('Returns the expected CSL output for a Swepub conference paper', async () => {
		expect(
			cslFromMainEntity(swepubConferencePaper as unknown as FramedData, vocabUtil)
		).toStrictEqual(expectedSwepubConferencePaper);
	});
});

const title = (t: string) => [{ '@type': 'Title', mainTitle: t, computedLabel: t }];
const person = (role: string, givenName: string, familyName: string) => ({
	'@type': 'Contribution',
	role: [{ '@id': `https://id.kb.se/relator/${role}` }],
	agent: { '@type': 'Person', givenName, familyName, computedLabel: `${familyName}, ${givenName}` }
});
const organization = (role: string, name: string[]) => ({
	'@type': 'Contribution',
	role: [{ '@id': `https://id.kb.se/relator/${role}` }],
	agent: { '@type': 'Organization', name, computedLabel: name.join(', ') }
});

// based on swepub oai:DiVA.org:his-1792
const swepubArticle = {
	'@id': 'https://swepub.kb.se/bib/swepub:oai:DiVA.org:his-1792',
	'@type': 'PhysicalResource',
	category: [
		{ '@id': 'https://id.kb.se/term/saobf/Print' },
		{ '@id': 'https://id.kb.se/term/saobf/ComponentPart' }
	],
	hasTitle: title('24,25-Dihydroxyvitamin D3 binds to catalase'),
	part: ['97:(6), sidorna 1259-1266'],
	instanceOf: {
		'@type': 'Monograph',
		category: [
			{ '@id': 'https://id.kb.se/term/rda/Text' },
			{ '@id': 'https://id.kb.se/term/swepub/svep/ref' },
			{ '@id': 'https://id.kb.se/term/swepub/output/publication/journal-article' }
		],
		contribution: [
			person('author', 'Dennis', 'Larsson'),
			person('author', 'Deryk', 'Anderson'),
			person('thesisAdvisor', 'Some', 'Supervisor'),
			{ '@type': 'Contribution', agent: { '@type': 'Person' } },
			organization('originator', ['Högskolan i Skövde', 'Institutionen för vård och natur']),
			organization('funder', ['Vetenskapsrådet'])
		]
	},
	identifiedBy: [
		{ '@type': 'URI', value: 'http://urn.kb.se/resolve?urn=urn:nbn:se:hj:diva-37361' },
		{ '@type': 'DOI', value: 'https://doi.org/10.1002/jcb.20717' }
	],
	isPartOf: [
		{
			'@type': 'Instance',
			instanceOf: { '@type': 'Work', computedLabel: '' },
			hasTitle: title('Journal of Cellular Biochemistry'),
			identifiedBy: [
				{ '@type': 'ISSN', value: '0730-2312' },
				{ '@type': 'ISSN', value: '1097-4644' }
			],
			volumeNumber: '97',
			issueNumber: '6',
			_pages: '1259-1266',
			computedLabel: 'Journal of Cellular Biochemistry'
		},
		// same journal again, without enumeration (seen in swepub)
		{
			'@type': 'Instance',
			hasTitle: title('Journal of cellular biochemistry (Print)')
		},
		{
			'@type': 'Instance',
			category: [{ '@id': 'https://id.kb.se/term/swepub/project' }],
			hasTitle: title('Some research project')
		}
	],
	publication: [
		{
			'@type': 'Publication',
			agent: { '@type': 'Agent', label: 'John Wiley & Sons', computedLabel: 'John Wiley & Sons' },
			date: '2006'
		}
	]
};

const expectedSwepubArticle = [
	{
		id: 'https://swepub.kb.se/bib/swepub:oai:DiVA.org:his-1792',
		type: 'article-journal',
		title: '24,25-Dihydroxyvitamin D3 binds to catalase',
		shortTitle: '24,25-Dihydroxyvitamin D3 binds to catalase',
		'container-title': 'Journal of Cellular Biochemistry',
		publisher: 'John Wiley & Sons',
		issued: { 'date-parts': [[2006]] },
		DOI: '10.1002/jcb.20717',
		ISSN: '0730-2312, 1097-4644',
		volume: '97',
		issue: '6',
		page: '1259-1266',
		author: [
			{ family: 'Larsson', given: 'Dennis' },
			{ family: 'Anderson', given: 'Deryk' }
		]
	}
];

// based on swepub oai:DiVA.org:liu-140926 and oai:DiVA.org:bth-6986
const swepubConferencePaper = {
	'@id': 'https://swepub.kb.se/bib/swepub:oai:DiVA.org:liu-140926',
	'@type': 'PhysicalResource',
	hasTitle: title('Vocal interactivity in cats'),
	instanceOf: {
		'@type': 'Monograph',
		category: [
			{ '@id': 'https://id.kb.se/term/rda/Text' },
			{ '@id': 'https://id.kb.se/term/swepub/output/conference/paper' }
		],
		contribution: [
			person('author', 'Susanne', 'Schötz'),
			person('editor', 'Angela', 'Dassow'),
			organization('originator', ['Lunds universitet', 'Fonetik']),
			organization('publisher', ['Blekinge Tekniska Högskola']),
			person('opponent', 'Some', 'Opponent')
		]
	},
	isPartOf: [
		{
			'@type': 'Instance',
			hasTitle: title('Proceedings of the 1st International Workshop on Vocal Interactivity'),
			identifiedBy: [{ '@type': 'ISBN', value: '9782956202905', qualifier: 'electronic' }],
			_pages: '5-6',
			seriesMembership: [
				{
					'@type': 'SeriesMembership',
					inSeries: {
						'@type': 'Instance',
						hasTitle: [
							{
								'@type': 'Title',
								mainTitle: 'Lecture Notes in Computer Science',
								partNumber: '2915'
							}
						]
					}
				}
			]
		},
		{
			'@type': 'Instance',
			hasTitle: title('')
		},
		{
			'@type': 'Instance',
			category: [{ '@id': 'https://id.kb.se/term/swepub/event' }],
			hasTitle: title('VIHAR 2017')
		}
	],
	publication: [
		{
			'@type': 'Publication',
			agent: { '@type': 'Agent', computedLabel: 'Scandinavian University Press' },
			place: { '@type': 'Place', label: 'Berlin', computedLabel: 'Berlin' },
			date: '2017-08-25'
		}
	]
};

const expectedSwepubConferencePaper = [
	{
		id: 'https://swepub.kb.se/bib/swepub:oai:DiVA.org:liu-140926',
		type: 'paper-conference',
		title: 'Vocal interactivity in cats',
		shortTitle: 'Vocal interactivity in cats',
		'container-title': 'Proceedings of the 1st International Workshop on Vocal Interactivity',
		publisher: 'Scandinavian University Press',
		'publisher-place': 'Berlin',
		issued: { 'date-parts': [[2017, 8, 25]] },
		ISBN: '9782956202905',
		page: '5-6',
		'event-title': 'VIHAR 2017',
		'collection-title': 'Lecture Notes in Computer Science',
		'collection-number': '2915',
		author: [{ family: 'Schötz', given: 'Susanne' }],
		editor: [{ family: 'Dassow', given: 'Angela' }]
	}
];

const expected = [
	{
		id: 'https://libris-qa.kb.se/0h96fs3b0c49qkt#it',
		type: 'document',
		title: 'Ture Sventon i London och Paris',
		shortTitle: 'Ture Sventon i London och Paris',
		publisher: 'MånPocket',
		'publisher-place': 'Stockholm',
		issued: {
			'date-parts': [['1987']]
		},
		'number-of-pages': '237, [1] s.',
		language: 'Svenska',
		ISBN: '9176423484',
		keyword: 'Sventon, Ture, (fiktiv gestalt)',
		author: [
			{
				family: 'Holmberg',
				given: 'Åke'
			}
		],
		illustrator: [
			{
				family: 'Hemmel',
				given: 'Sven'
			}
		]
	}
];
