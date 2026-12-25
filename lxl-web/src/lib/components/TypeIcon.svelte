<script lang="ts">
	import BiBook from '~icons/bi/book';
	import BiBox from '~icons/bi/box';
	import BiBoxSeam from '~icons/bi/box-seam';
	import BiBoxes from '~icons/bi/boxes';
	import BiCardImage from '~icons/bi/card-image';
	import BiDatabase from '~icons/bi/database';
	import BiFilm from '~icons/bi/film';
	import BiGlobeEuropeAfrica from '~icons/bi/globe-europe-africa';
	import BiLaptop from '~icons/bi/laptop';
	import BiListColumnsReversed from '~icons/bi/list-columns-reverse';
	import BiMap from '~icons/bi/map';
	import BiMusicNoteBeamed from '~icons/bi/music-note-beamed';
	import BiMusicNoteList from '~icons/bi/music-note-list';
	import BiNewsPaper from '~icons/bi/newspaper';
	import BiPeople from '~icons/bi/people';
	import BiPerson from '~icons/bi/person';
	import BiSlashLg from '~icons/bi/slash-lg';
	import BiSoundWave from '~icons/bi/soundwave';
	import BiVectorPen from '~icons/bi/vector-pen';
	import BiTag from '~icons/bi/tag';
	import BiGlobe from '~icons/bi/globe';
	import IconLibrary from '~icons/custom/library';
	import IconLibraryOrg from '~icons/custom/library-org';
	import BiAlphabet from '~icons/bi/alphabet-uppercase';
	import BiGeoAlt from '~icons/bi/geo-alt';
	import BiClockHistory from '~icons/bi/clock-history';
	import BiBank from '~icons/bi/bank';
	import BiJournalText from '~icons/bi/journal-text';
	import BiFileText from '~icons/bi/file-text';
	import type { SVGAttributes } from 'svelte/elements';
	import type { Component } from 'svelte';

	type Props = { type: string[]; class?: string };
	type IconType = Component<SVGAttributes<SVGSVGElement>>;

	const { type, class: className = '' }: Props = $props();

	const ICONS: Record<string, IconType> = {
		Bibliography: BiListColumnsReversed,
		Country: BiGeoAlt,
		GenreForm: BiTag,
		Geographic: BiGeoAlt,
		Language: BiGlobe,
		Library: IconLibrary,
		'bibdb:Organization': IconLibraryOrg,
		Organization: BiBank,
		Person: BiPerson,
		Temporal: BiClockHistory,
		Topic: BiAlphabet,
		Work: BiSlashLg,
		Family: BiPeople,

		// 'book'
		_book: BiBook,
		_book_braille: BiBook,
		Literature: BiBook,
		'Sk%C3%B6nlitteratur': BiBook,
		Facklitteratur: BiBook,
		'Barn-%20och%20ungdomslitteratur': BiBook,

		Text: BiFileText,

		// categories / old work types
		Cartography: BiMap,
		Kartor: BiMap,
		'Kartografiskt%20material': BiMap,
		MovingImage: BiFilm,
		Music: BiMusicNoteBeamed,
		Musik: BiMusicNoteBeamed,
		Object: BiBox,
		ThreeDimensionalForm: BiBox,
		Software: BiLaptop,
		StillImage: BiCardImage,

		Audiobook: BiSoundWave,
		'Ljudb%C3%B6cker': BiSoundWave,
		NotatedMusic: BiMusicNoteList,
		Kit: BiBoxSeam,
		Databaser: BiDatabase,
		'Seriella%20publikationer': BiNewsPaper,
		Periodika: BiNewsPaper,
		Kartglober: BiGlobeEuropeAfrica,

		// Old work types
		Audio: BiSoundWave,
		Dataset: BiDatabase,
		ManuscriptNotatedMusic: BiMusicNoteList,
		ManuscriptText: BiVectorPen,
		MixedMaterial: BiBoxes,
		Multimedia: BiLaptop,

		// New work types
		Collection: BiBoxes,
		Integrating: BiDatabase,

		//Serial: ???,

		// Uppsök
		uppsok: BiJournalText
	};

	const TypeIcon = $derived.by(() => {
		const key = Array.isArray(type) && type.find((key) => key in ICONS);
		return key ? ICONS[key] : undefined;
	});
</script>

{#if TypeIcon}
	<TypeIcon class={className} aria-hidden="true" />
{/if}
