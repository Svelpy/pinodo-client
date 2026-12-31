<script lang="ts">
	import { resolve } from '$app/paths';
	import { Badge } from '#lib/components/ui/index.ts';
	import type { Producto } from '#lib/interfaces/index.ts';
	import {
		formatBoolean,
		formatDate,
		formatDateTime,
		formatNumber,
		formatRelativeTime
	} from '#lib/utils/index.ts';
	import ProductoActions from './productoActions.svelte';
	import ProductoColores from './productoColores.svelte';
	import ProductoPortada from './productoPortada.svelte';
	import ProductoPrecio from './productoPrecio.svelte';

	interface Props {
		producto: Producto;
		onShare?: (producto: Producto) => void;
		onToggleVisible?: (producto: Producto) => void;
		onDelete?: (producto: Producto) => void;
	}

	let { producto, onShare, onToggleVisible, onDelete }: Props = $props();

	const sinStock = $derived(producto.resumen.stock_total === 0);
</script>

<article
	class="flex gap-3 border border-light-one_d bg-light-one p-4 dark:border-dark-one_d dark:bg-dark-one"
>
	<ProductoPortada
		url={producto.resumen.portada_url}
		alt="Portada de {producto.nombre}"
		class="size-16"
	/>
	<div class="min-w-0 flex-1">
		<h3 class="font-semibold break-normal text-light-two dark:text-dark-two">
			<a href={resolve('/panel/productos/[id]', { id: producto.id })} class="hover:underline">
				{producto.nombre}
			</a>
		</h3>
		<p class="truncate text-xs text-light-two_d dark:text-dark-two_d">{producto.seccion.nombre}</p>

		<ProductoPrecio resumen={producto.resumen} class="mt-3" />

		<div class="mt-3">
			<ProductoColores colores={producto.resumen.colores} max={4} />
		</div>

		<div class="mt-3 flex flex-wrap items-center gap-2">
			<Badge variant={producto.is_visible ? 'success' : 'secondary'} dot>
				{formatBoolean(producto.is_visible, { trueLabel: 'Visible', falseLabel: 'Oculto' })}
			</Badge>
			{#if sinStock}
				<Badge variant="warning" size="sm">Sin stock</Badge>
			{:else}
				<span class="text-xs text-light-two_d dark:text-dark-two_d">
					Stock: {formatNumber(producto.resumen.stock_total)}
				</span>
			{/if}
		</div>
		<dl
			class="mt-3 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs text-light-two_d dark:text-dark-two_d"
		>
			<dt>Creado</dt>
			<dd>{formatDate(producto.created_at)}</dd>
			<dt>Actualizado</dt>
			<dd title={formatDateTime(producto.updated_at)}>
				{formatRelativeTime(producto.updated_at)}
			</dd>
		</dl>
	</div>
	<div class="-mt-1.5 -mr-2 shrink-0 self-start">
		<ProductoActions {producto} {onShare} {onToggleVisible} {onDelete} />
	</div>
</article>
