<script lang="ts">
	import type { Component } from 'svelte';
	import type { Role } from '#lib/config/index.ts';
	import { resolveRoute, type StaticRouteId } from '#lib/config/routeAccess.config.ts';
	import { ArrowUpRightIcon, PlusIcon } from '#lib/icons/outline/index.ts';
	import { canAccessRoute } from '#lib/utils/index.ts';

	interface Props {
		role: Role | null;
	}

	let { role }: Props = $props();

	interface Atajo {
		id: string;
		label: string;
		route: StaticRouteId;
		icon: Component<{ class?: string }>;
		/** Se abre en otra pestaña (la tienda pública) */
		externo?: boolean;
	}

	// Las tareas más frecuentes del día a día; cada rol ve solo las páginas que puede abrir
	const ATAJOS: Atajo[] = [
		{
			id: 'nuevo-producto',
			label: 'Nuevo producto',
			route: '/panel/productos/nuevo',
			icon: PlusIcon
		},
		{
			id: 'tienda',
			label: 'Ver tienda',
			route: '/(tienda)',
			icon: ArrowUpRightIcon,
			externo: true
		}
	];

	const atajos = $derived(
		ATAJOS.filter((atajo) => atajo.externo || canAccessRoute(role, atajo.route))
	);
</script>

{#if atajos.length > 0}
	<ul class="flex flex-wrap gap-3">
		{#each atajos as atajo (atajo.id)}
			{@const Icon = atajo.icon}
			<li>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolve() en el href -->
				<a
					href={resolveRoute(atajo.route)}
					target={atajo.externo ? '_blank' : undefined}
					rel={atajo.externo ? 'noopener' : undefined}
					class="inline-flex h-11 items-center gap-2 border border-light-four px-4 text-sm text-light-two transition-colors hover:border-light-two dark:border-dark-four_d dark:text-dark-two dark:hover:border-dark-two"
				>
					<Icon class="size-4" />
					{atajo.label}
				</a>
			</li>
		{/each}
	</ul>
{/if}
