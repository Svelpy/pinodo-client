<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import type { Role } from '#lib/config/index.ts';
	import type { VentaResumen } from '#lib/interfaces/index.ts';
	import { PlusIcon } from '#lib/icons/outline/index.ts';
	import { errorService, ventaService } from '#lib/services/index.ts';
	import { formatCurrency, puedeRegistrarVenta, todayISO } from '#lib/utils/index.ts';

	interface Props {
		role: Role | null;
	}

	let { role }: Props = $props();

	let resumen = $state<VentaResumen | null>(null);
	let error = $state('');

	// Solo interesa el resumen (suma todo el filtro, no la página): se pide una venta nada más
	async function cargar() {
		error = '';
		const hoy = todayISO();
		try {
			({ resumen } = await ventaService.list({ desde: hoy, hasta: hoy, per_page: 1 }));
		} catch (cause) {
			error = errorService.getMessage(cause);
		}
	}

	onMount(cargar);
</script>

<section
	aria-labelledby="inicio-caja"
	class="flex flex-wrap items-end justify-between gap-6 bg-light-three p-5 text-light-one sm:p-8 dark:bg-dark-one_d dark:text-dark-two"
>
	<div class="min-w-0">
		<h2 id="inicio-caja" class="text-sm">Cobrado hoy</h2>
		{#if error}
			<p role="alert" class="mt-2 text-sm">
				{error}
				<button type="button" onclick={cargar} class="underline underline-offset-4">
					Reintentar
				</button>
			</p>
		{:else}
			<p class="mt-1 text-4xl font-semibold tabular-nums sm:text-5xl" aria-live="polite">
				{resumen ? formatCurrency(resumen.confirmada.total) : '—'}
			</p>
			<p class="mt-3 text-sm opacity-80">
				Pedidos de hoy por cobrar:
				<span class="tabular-nums">{resumen ? formatCurrency(resumen.pendiente) : '—'}</span>
			</p>
		{/if}
	</div>

	<div class="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
		<a
			href={resolve('/panel/ventas/historial')}
			class="inline-flex h-12 items-center justify-center border border-current px-5 text-sm transition-opacity hover:opacity-80"
		>
			Ver ventas de hoy
		</a>
		{#if puedeRegistrarVenta(role)}
			<a
				href={resolve('/panel/ventas')}
				class="inline-flex h-12 items-center justify-center gap-2 bg-light-one px-6 text-sm font-semibold text-light-three transition-colors hover:bg-light-one_d dark:bg-dark-two dark:text-dark-one dark:hover:bg-dark-two_d"
			>
				<PlusIcon class="size-5" />
				Nueva venta
			</a>
		{/if}
	</div>
</section>
