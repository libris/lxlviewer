import { Decoration, EditorView, WidgetType } from '@codemirror/view';
import type { QualifierRendererProps } from '#lib/types/lxlQualifierPlugin.js';
import type { Range } from '@codemirror/state';
import { qualifierStateField } from './qualifierValidation.js';
import { qualifierRenderFacet } from './qualifierFacet.js';
import { startEditingQualifier } from './qualifierEffects.js';

class QualifierWidget extends WidgetType {
	private cleanup?: () => void;

	constructor(readonly props: QualifierRendererProps) {
		super();
	}

	eq(other: QualifierWidget): boolean {
		return (
			this.props.keyLabel === other.props.keyLabel &&
			this.props.operator === other.props.operator &&
			this.props.valueLabel === other.props.valueLabel &&
			this.props.removeLink === other.props.removeLink
		);
	}
	get estimatedHeight(): number {
		return 32;
	}

	toDOM(view: EditorView): HTMLElement {
		const container = document.createElement('span');
		container.className = 'atomic';
		container.setAttribute('style', 'margin-inline: 2px');

		container.ondblclick = () => {
			if (this.props.atomicFrom != null && this.props.atomicTo != null) {
				view.dispatch({
					effects: startEditingQualifier.of({
						from: this.props.atomicFrom,
						to: this.props.atomicTo
					}),
					selection: { anchor: this.props.atomicTo }
				});
			}
		};

		this.ignoreEvent = (e) => {
			const maybeLink = e.target as HTMLAnchorElement;
			if (maybeLink?.href) {
				// don't expand on remove link click
				return true;
			}
			return false;
		};

		const render = view.state.facet(qualifierRenderFacet);
		if (render) {
			const result = render(container, this.props);
			this.cleanup = result?.destroy;
		}

		return container;
	}

	destroy() {
		this.cleanup?.();
	}
}

export function addDecorations(view: EditorView) {
	const SHOW_GHOST_GROUP = false;
	const { qualifiers, editing } = view.state.field(qualifierStateField);
	const decorations: Range<Decoration>[] = [];

	qualifiers.forEach((qualifier) => {
		const isEditing = editing && qualifier.node.from === editing.from;
		const valueNode = qualifier.node.getChild('QualifierValue');

		if (!qualifier.invalid || isEditing) {
			// qualifier wrapper mark (valid & editing)
			decorations.push(
				Decoration.mark({
					class: `lxl-qualifier${isEditing ? ' editing' : ''}`,
					inclusive: true
				}).range(qualifier.node.from, qualifier.node.to)
			);
		}

		if (!qualifier.invalid && !isEditing) {
			// value mark for non-atomic (valid & not editing)
			if (!qualifier.valueLabel && valueNode) {
				decorations.push(
					Decoration.mark({
						class: 'lxl-qualifier-value editable',
						inclusive: false
					}).range(valueNode.from, valueNode.node.to)
				);
			}

			// hide ghost groups (valid & not editing)
			if (valueNode) {
				const ghostGroup = valueNode.getChild('QualifierOuterGroup');

				if (ghostGroup && !SHOW_GHOST_GROUP) {
					const doc = view.state.doc.toString();
					const openingParens = ghostGroup.from;
					const closingParens = ghostGroup.to;

					if (
						doc.slice(openingParens, openingParens + 1) === '(' &&
						doc.slice(closingParens - 1, closingParens) === ')'
					) {
						const ghostParenMark = Decoration.mark({
							class: 'lxl-ghost-paren',
							attributes: { 'aria-hidden': 'true' }
						});

						decorations.push(ghostParenMark.range(openingParens, openingParens + 1));
						decorations.push(ghostParenMark.range(closingParens - 1, closingParens));
					}
				}
			}

			// qualifier atomic widget (valid & not editing)
			if (qualifier.atomicFrom != null) {
				const operatorNode = qualifier.node.getChild('QualifierOperator');
				const operator = operatorNode
					? view.state.doc.toString().slice(operatorNode?.from, operatorNode?.to)
					: '';

				decorations.push(
					Decoration.replace({
						widget: new QualifierWidget({ operator, ...qualifier })
					}).range(qualifier.atomicFrom, qualifier.atomicTo)
				);
			}
		}
		if (qualifier.invalid && isEditing) {
			// Add invalid key mark decoration (invalid && editing)
			const invalidKey = Decoration.mark({
				class: 'lxl-invalid',
				inclusive: false
			});

			decorations.push(invalidKey.range(editing.from, editing.to));
		}
	});
	return Decoration.set(decorations, true);
}
