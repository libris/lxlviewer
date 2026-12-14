<script lang="ts">
	import { PUBLIC_DEBUG_SUPERSEARCH } from '$app/env/public';
	import { lxlQueryLanguage } from 'codemirror-lang-lxlquery';
	import { getSearchContext } from '#lib/contexts/search.js';
	import { type QualifierSuggestion2, QualifierSuggestionShowIn } from '#lib/types/search.js';
	import { getParentNodeByType, type Selection } from 'supersearch';
	import IconFilter from '~icons/bi/filter';
	import { page } from '$app/state';
	import IconArrowUpLeft from '~icons/bi/arrow-up-left';
	import { resolve } from '$app/paths';
	import { toQueryKey } from '#lib/utils/qualifierKey.js';

	function debugLog(message: unknown) {
		if (PUBLIC_DEBUG_SUPERSEARCH && PUBLIC_DEBUG_SUPERSEARCH.toLowerCase() === 'true') {
			console.log('DEBUG ADD QUALIFIER KEY:', (message as object).toString());
		}
	}

	type Props = {
		rowIndex: number;
		getCellId: (rowIndex: number, cellIndex: number) => string | undefined;
		isFocusedRow: (rowIndex: number) => boolean | undefined;
		isFocusedCell: (rowIndex: number, cellIndex: number) => boolean | undefined;
		qualifierSuggestions: QualifierSuggestion2[];
		query: string;
		selection: Selection | undefined;
	};

	let {
		qualifierSuggestions,
		rowIndex,
		getCellId,
		isFocusedRow,
		isFocusedCell,
		query,
		selection
	}: Props = $props();

	const searchContext = getSearchContext();

	type QueryPart = { from: number; to: number; value: string };

	const maxQualifierLabelWords = $derived(
		page.data.qualifierSuggestions.reduce(
			(acc: number, qs: QualifierSuggestion2) =>
				Math.max(acc, (qs.label.match(/\s/g) || []).length),
			1
		)
	);

	function getFilteredQualifierSuggenstions(
		qualifierSuggestions: QualifierSuggestion2[],
		query: string,
		selection: Selection | undefined
	) {
		const SUGGESTIONS_LIMIT = 7;
		if (selection && query.length) {
			const tree = lxlQueryLanguage.parser.parse(query);
			const nodeBefore = tree.resolveInner(selection.from, -1);

			if (
				(nodeBefore.name === 'String' || nodeBefore.name === 'Query') &&
				!getParentNodeByType(nodeBefore, 'QualifierValue')
			) {
				const treeCursor = nodeBefore.cursor();
				let queryParts: QueryPart[] =
					nodeBefore.name === 'String' || nodeBefore.name === 'Query'
						? [
								{
									from: nodeBefore.from,
									to: nodeBefore.to,
									value: query.slice(nodeBefore.from, nodeBefore.to)
								}
							]
						: [];

				while (
					queryParts.length <= maxQualifierLabelWords &&
					treeCursor.prevSibling() &&
					treeCursor.name === 'String'
				) {
					queryParts.unshift({
						from: treeCursor.from,
						to: treeCursor.to,
						value: query.slice(treeCursor.from, treeCursor.to)
					});
				}

				const filtered = qualifierSuggestions
					.map((qualifier) => getScoreAndReplaceSelection(qualifier, queryParts))
					.filter(({ score }) => score)
					.sort((a, b) => b.score - a.score)
					.slice(0, SUGGESTIONS_LIMIT);

				if (filtered.length) {
					return filtered;
				}
			}
		}

		return qualifierSuggestions
			.filter((qualifier) => qualifier.showIn === QualifierSuggestionShowIn.featured)
			.map((qualifier) => ({ qualifier }));
	}

	function getScoreAndReplaceSelection(qualifier: QualifierSuggestion2, queryParts: QueryPart[]) {
		return queryParts.reduce(
			(
				acc,
				part,
				index
			): {
				qualifier: QualifierSuggestion2;
				score: number;
				replaceSelection?: { from: number; to: number };
			} => {
				const needle = queryParts
					.slice(index)
					.map((p) => p.value.toLowerCase())
					.join(' ');
				let partScore = 0;
				if (prefixMatch(needle, qualifier.label)) {
					partScore += 20;
				}
				if (prefixMatch(needle, qualifier.key)) {
					partScore += 10;
				}
				for (const s of qualifier.queryCodes) {
					if (prefixMatch(needle, s)) {
						partScore += 1;
					}
				}
				for (const s of qualifier.altLabels) {
					if (prefixMatch(needle, s)) {
						partScore += 1;
					}
				}
				if (partScore) {
					if (
						qualifier.showIn === QualifierSuggestionShowIn.featured ||
						qualifier.showIn === QualifierSuggestionShowIn.boosted
					) {
						partScore += 10;
					}
					return {
						qualifier,
						score: acc.score + partScore,
						replaceSelection: {
							from:
								index && acc.replaceSelection && typeof acc.replaceSelection.from === 'number'
									? acc.replaceSelection.from
									: part.from,
							to: part.to
						}
					};
				}
				return acc;
			},
			{ qualifier, score: 0 }
		);
	}

	function prefixMatch(needle: string, haystack: string) {
		return haystack.toLowerCase().startsWith(needle);
	}

	function addQualifierKey(key: string, replaceSelection?: { from: number; to: number }) {
		const qualifierKey = toQueryKey(key);
		const superSearch = searchContext.superSearch;
		if (!superSearch) {
			return;
		}

		superSearch.getExpandedEditorView()?.focus();

		const query = superSearch.getQuery();
		const selection = superSearch.getSelection();
		const userEvent = 'input.complete';

		if (replaceSelection) {
			if (!page.state.expandedSuperSearch) {
				superSearch.showExpandedSearch();
			}

			const insert = `${qualifierKey}:()`;
			superSearch.dispatchChange({
				change: {
					from: replaceSelection.from,
					to: replaceSelection.to,
					insert
				},
				selection: {
					anchor: replaceSelection.from + insert.length - 1,
					head: replaceSelection.from + insert.length - 1
				},
				userEvent
			});
			return;
		} else if (query && selection) {
			const tree = lxlQueryLanguage.parser.parse(query);
			const nodeBefore = tree.resolveInner(selection.head, -1);
			const node = tree.resolveInner(selection.head, 0);
			const nodeAfter = tree.resolveInner(selection.head, 1);

			const hasCharBefore = /\S/.test(query.charAt(selection.from - 1));
			const hasCharAfter = /\S/.test(query.charAt(selection.to));
			if (node.type.name === 'Qualifier' || node.type.name === 'QualifierOuterGroup') {
				debugLog('add qualifier key after Qualifier or QualifierOuterGroup');
				const insert = ` ${qualifierKey}:()`;
				superSearch.dispatchChange({
					change: {
						from: node.to,
						to: node.to,
						insert
					},
					selection: {
						anchor: node.to + insert.length - 1,
						head: node.to + insert.length - 1
					},
					userEvent
				});
				return;
			}

			if (
				node.parent?.type.name === 'QualifierValue' ||
				node.parent?.type.name === 'QualifierOuterGroup'
			) {
				debugLog('insert value after parent QualifierValue or parent QualifierOuterpGroup');
				const insert = ` ${qualifierKey}:()`;
				superSearch.dispatchChange({
					change: {
						from: node.parent.to,
						to: node.parent.to,
						insert
					},
					selection: {
						anchor: node.parent.to + insert.length - 1,
						head: node.parent.to + insert.length - 1
					},
					userEvent
				});
				return;
			}

			if (
				!selection.empty &&
				(nodeBefore.type.name === 'Query' || nodeBefore.type.name === 'String') &&
				(nodeAfter.type.name === 'Query' || nodeAfter.type.name === 'String')
			) {
				debugLog(
					'add selected value as qualifier key if both anchor and head is Qualifier or String'
				);
				const slicedValue = query.slice(selection.from, selection.to);
				const insert =
					(hasCharBefore ? ' ' : '') +
					`${qualifierKey}:(${slicedValue})` +
					(hasCharAfter ? ' ' : '');
				superSearch.dispatchChange({
					change: {
						from: selection.from,
						to: selection.to,
						insert
					},
					selection: {
						anchor: selection.from + insert.length - (hasCharAfter ? 2 : 1),
						head: selection.from + insert.length - (hasCharAfter ? 2 : 1)
					},
					userEvent
				});
				return;
			}

			if (!hasCharBefore && !hasCharAfter) {
				debugLog('add qualifier key on empty input');
				const insert = `${qualifierKey}:()`;
				superSearch.dispatchChange({
					change: {
						from: selection.head,
						to: selection.head,
						insert
					},
					selection: {
						anchor: selection.head + insert.length - 1,
						head: selection.head + insert.length - 1
					},
					userEvent
				});
				return;
			}

			if (hasCharBefore && !hasCharAfter) {
				debugLog('add qualifier key when selection is at end of string');
				const insert = ` ${qualifierKey}:()`;
				superSearch.dispatchChange({
					change: {
						from: selection.head,
						to: selection.head,
						insert
					},
					selection: {
						anchor: selection.head + insert.length - 1,
						head: selection.head + insert.length - 1
					},
					userEvent
				});
				return;
			}

			if (!hasCharBefore && hasCharAfter) {
				debugLog('add qualifier key when selection is at start of string');
				const insert = `${qualifierKey}:() `;
				superSearch.dispatchChange({
					change: {
						from: selection.head,
						to: selection.head,
						insert
					},
					selection: {
						anchor: selection.head + insert.length - 2,
						head: selection.head + insert.length - 2
					},
					userEvent
				});
				return;
			}

			if (
				hasCharBefore &&
				hasCharAfter &&
				nodeBefore.type.name === 'String' &&
				node.type.name === 'String' &&
				nodeAfter.type.name === 'String'
			) {
				debugLog('add qualifier key when selection is in the middle of string');
				const insert = ` ${qualifierKey}:()`;
				superSearch.dispatchChange({
					change: {
						from: nodeAfter.to,
						to: nodeAfter.to,
						insert
					},
					selection: {
						anchor: node.to + insert.length - 1,
						head: node.to + insert.length - 1
					},
					userEvent
				});
				return;
			}

			if (node.type.name === 'Group') {
				debugLog('add qualifier key in group');

				const insert = `${qualifierKey}:()`;
				superSearch.dispatchChange({
					change: {
						from: selection.head,
						to: selection.head,
						insert
					},
					selection: {
						anchor: selection.head + insert.length - 1,
						head: selection.head + insert.length - 1
					},
					userEvent
				});
				return;
			}
		}

		debugLog("Add qualifier key at end as fallback (e.g. if selection isn't available");
		const hasCharBefore = /\S/.test(query.charAt(Math.max(0, query.length - 1)));
		const insert = `${hasCharBefore ? ' ' : ''}${qualifierKey}:()`;
		superSearch.dispatchChange({
			change: {
				from: query.length,
				to: query.length,
				insert
			},
			selection: {
				anchor: query.length + insert.length - 1,
				head: query.length + insert.length - 1
			},
			userEvent
		});
	}

	const filteredQualifierSuggestions = $derived(
		getFilteredQualifierSuggenstions(qualifierSuggestions, query, selection)
	);
</script>

<div
	role="row"
	class={[
		'flex items-center mx-1 rounded-lg relative lg:mx-3',
		isFocusedRow(rowIndex) && 'bg-accent-50/75'
	]}
>
	<div
		class={[
			'min-h-11 2xl:min-h-12 flex items-center gap-2 font-medium text-subtle rounded-lg cursor-default pointer-events-none'
		]}
	>
		<span class="flex items-center gap-2.5 whitespace-nowrap text-sm mr-4">
			<span class="size-6 items-center justify-center ml-2.5 mr-2 sm:ml-3 sm:mr-1.5 flex">
				<IconFilter aria-hidden="true" class="text-link size-5.5" />
			</span>
			<span id="supersearch-add-qualifier-key-label">
				{page.data.t('supersearch.addQualifiers')}
			</span>
		</span>
	</div>
	<ul
		class="scrollbar-hidden flex min-h-12 items-center gap-2 overflow-x-auto p-0.5"
		aria-labelledby="supersearch-add-qualifier-key-label"
	>
		{#each filteredQualifierSuggestions as { qualifier, replaceSelection }, cellIndex (qualifier.key)}
			<li>
				<button
					type="button"
					id={getCellId(rowIndex, cellIndex)}
					class={[
						'lxl-qualifier lxl-qualifier-key active:border-accent-400! active:bg-accent-200! first-letter:uppercase',
						isFocusedCell(rowIndex, cellIndex) && 'focused-cell'
					]}
					onclick={() => addQualifierKey(qualifier.key, replaceSelection)}
				>
					{qualifier.label}
				</button>
			</li>
		{/each}
		<li>
			<a
				id={getCellId(rowIndex, filteredQualifierSuggestions.length)}
				href={resolve(
					page.data.localizeHref(
						'/help/filters' + `${query ? `?_q=${encodeURIComponent(query)}` : ''}`
					)
				)}
				class={[
					'text-link text-sm h-full py-1.5 px-1 flex items-center justify-center rounded-md whitespace-nowrap',
					isFocusedCell(rowIndex, filteredQualifierSuggestions.length) && 'focused-cell'
				]}
			>
				{page.data.t('supersearch.moreQualifiers')}
			</a>
		</li>
	</ul>
	{#if isFocusedRow(rowIndex) && !isFocusedCell(rowIndex, filteredQualifierSuggestions.length)}
		<span class="hidden xl:block px-4 items-center justify-center ml-auto">
			<IconArrowUpLeft class="text-link size-4.25" aria-hidden="true" />
		</span>
	{/if}
</div>

<style lang="postcss">
	@reference 'tailwindcss';
	ul {
		& :global(.lxl-qualifier-key) {
			@apply rounded-md;
		}
		& :global(.lxl-qualifier-key),
		& :global(.atomic .lxl-qualifier-value) {
			&:hover {
				background-color: var(--color-accent-100);
			}
		}
	}
</style>
