<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { MainLayout } from '#lib/components/layout/index.ts';
	import { Button, EmptyState } from '#lib/components/ui/index.ts';
	import { VentaCaja } from '#lib/components/features/panel/ventas/index.ts';
	import { LockIcon } from '#lib/icons/outline/index.ts';
	import { currentRole } from '#lib/stores/index.ts';
	import { PEDIDO_ITEMS_PARAM, parsePedidoItems, puedeRegistrarVenta } from '#lib/utils/index.ts';

	const puedeVender = $derived(puedeRegistrarVenta($currentRole));

	// Pedido de WhatsApp (`?items=SKU_ID:CANTIDAD,…`): se lee una sola vez, al abrir la página
	const pedido = untrack(() => {
		const raw = page.url.searchParams.get(PEDIDO_ITEMS_PARAM);
		return raw === null ? null : parsePedidoItems(raw);
	});

	// Ya está en el carrito: se quita del enlace para que recargar no lo vuelva a sumar
	async function quitarPedidoDeUrl() {
		const resto = [...page.url.searchParams].filter(([key]) => key !== PEDIDO_ITEMS_PARAM);
		const query = resto.length > 0 ? `?${new URLSearchParams(resto)}` : '';
		const href = `${resolve('/panel/ventas')}${query}${page.url.hash}`;
		try {
			// Navegación superficial: cambia la URL sin volver a ejecutar los load
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- href parte de resolve()
			await goto(href, { state: page.state, shallow: true, replace: true });
		} catch {
			// El router aún no terminó de arrancar: se reemplaza la entrada conservando su estado
			history.replaceState(history.state, '', href);
		}
	}
</script>

<MainLayout title="Nueva venta" noIndex class="mx-auto max-w-screen-2xl">
	{#if puedeVender}
		<VentaCaja {pedido} onPedidoCargado={quitarPedidoDeUrl} />
	{:else}
		<div class="border border-light-one_d dark:border-dark-one_d">
			<EmptyState
				icon={LockIcon}
				title="Tu rol no puede registrar ventas"
				description="Puedes consultar las ventas y pedidos registrados en el historial."
			>
				<Button variant="outline" href={resolve('/panel/ventas/historial')}>
					Ver historial de ventas
				</Button>
			</EmptyState>
		</div>
	{/if}
</MainLayout>
