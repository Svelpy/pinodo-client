<script lang="ts">
	import { untrack } from 'svelte';
	import { replaceState } from '$app/navigation';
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
	function quitarPedidoDeUrl() {
		const url = new URL(page.url);
		url.searchParams.delete(PEDIDO_ITEMS_PARAM);
		replaceState(url, page.state);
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
