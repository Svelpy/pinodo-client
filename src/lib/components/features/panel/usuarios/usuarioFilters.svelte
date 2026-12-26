<script lang="ts">
	import { Select } from '#lib/components/ui/index.ts';
	import type { Role } from '#lib/config/index.ts';
	import { ROLE_LABEL } from '#lib/constants/index.ts';

	interface Props {
		/** Roles que el usuario actual puede listar: el suyo y los inferiores */
		roles: readonly Role[];
		/** null = sin filtro (todos los roles) */
		role: Role | null;
		onChange: (role: Role | null) => void;
	}

	let { roles, role, onChange }: Props = $props();
</script>

<div class="w-full sm:w-64">
	<Select
		id="usuarios-rol"
		label="Rol"
		compact
		value={role ?? ''}
		onchange={(event) => onChange((event.currentTarget.value as Role) || null)}
	>
		<option value="">Todos</option>
		{#each roles as value (value)}
			<option {value}>{ROLE_LABEL[value]}</option>
		{/each}
	</Select>
</div>
