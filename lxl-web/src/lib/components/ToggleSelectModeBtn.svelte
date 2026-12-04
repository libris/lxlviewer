<script lang="ts">
	import { getUserSettings } from '#lib/contexts/userSettings.ts';
	import { page } from '$app/state';
	import BiToggleOff from '~icons/bi/toggle-off';
	import BiToggleOn from '~icons/bi/toggle-on';

	const userSettings = getUserSettings();
	let selectableResults = $state(userSettings?.selectableResults);

	const ToggleComponent = $derived(selectableResults ? BiToggleOn : BiToggleOff);

	function toggleSelectableResults() {
		selectableResults = !selectableResults;
		userSettings.setSelectableResults(selectableResults);
	}
</script>

<button
	type="button"
	role="switch"
	aria-checked={selectableResults}
	class="btn btn-ghost h-4 gap-2 text-sm sm:text-xs"
	onclick={toggleSelectableResults}
>
	<span class="whitespace-nowrap">{page.data.t('selection.selectMultiple')}</span>
	<ToggleComponent
		aria-hidden="true"
		class={['text-2xl', selectableResults ? 'text-accent' : 'text-subtle']}
	/>
</button>
