<script lang="ts">
	import { Select } from '#lib/components/ui/index.ts';

	interface Props {
		/** null = sin filtro (todas las secciones) */
		isVisible: boolean | null;
		onChange: (isVisible: boolean | null) => void;
	}

	let { isVisible, onChange }: Props = $props();

	const toValue = (value: boolean | null) => (value === null ? '' : String(value));

	function handleChange(event: Event & { currentTarget: HTMLSelectElement }) {
		const { value } = event.currentTarget;
		onChange(value === '' ? null : value === 'true');
	}
</script>

<div class="w-full sm:w-64">
	<Select
		id="secciones-visibilidad"
		label="Visibilidad"
		compact
		value={toValue(isVisible)}
		onchange={handleChange}
	>
		<option value="">Todas</option>
		<option value="true">Visibles</option>
		<option value="false">Ocultas</option>
	</Select>
</div>
