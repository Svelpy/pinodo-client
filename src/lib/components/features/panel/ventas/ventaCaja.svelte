<script lang="ts">
	import { onDestroy, onMount, untrack } from 'svelte';
	import { Sheet } from '#lib/components/ui/index.ts';
	import { VENTA_CANAL } from '#lib/constants/index.ts';
	import { ShoppingCartIcon } from '#lib/icons/outline/index.ts';
	import type {
		CajaAviso,
		CarritoAccion,
		CarritoLinea,
		SkuInventario,
		VentaCheckoutValues,
		VentaDetalle
	} from '#lib/interfaces/index.ts';
	import { AppError, errorService, skuService, ventaService } from '#lib/services/index.ts';
	import {
		agregarAlCarrito,
		avisoPedido,
		borrarBorradorVenta,
		cargarPedido,
		calcularTotales,
		erroresEnPagosOriginales,
		formatCurrency,
		guardarBorradorVenta,
		hayPreciosDistintos,
		leerBorradorVenta,
		liquidarPagos,
		pagoInicial,
		parseMonto,
		sincronizarLineas,
		toItemsRequest,
		validateSchemaDeep,
		type PedidoParseado
	} from '#lib/utils/index.ts';
	import { createVentaCheckoutSchema } from '#lib/zod/index.ts';
	import VentaBuscador from './ventaBuscador.svelte';
	import VentaCarrito from './ventaCarrito.svelte';
	import VentaCobro from './ventaCobro.svelte';
	import VentaExitoModal from './ventaExitoModal.svelte';
	import VentaScannerModal, { soportaEscaneoCamara } from './ventaScannerModal.svelte';

	interface Props {
		/** Pedido pendiente que se edita; sin él se registra una venta nueva */
		venta?: VentaDetalle | null;
		/** Líneas del pedido que se edita (con stock y precio de hoy) */
		lineasIniciales?: CarritoLinea[];
		/** Puede registrar o modificar ventas (si no, solo consulta el inventario) */
		puedeVender?: boolean;
		/** Edición guardada; el pedido sigue pendiente y se cobra desde su detalle */
		onGuardado?: (venta: VentaDetalle) => void;
		/** Pedido de WhatsApp que llega en el enlace (`?items=`): se suma al carrito al abrir */
		pedido?: PedidoParseado | null;
		/** El pedido del enlace ya quedó en el carrito: la página quita `items` de la URL */
		onPedidoCargado?: () => void;
	}

	let {
		venta = null,
		lineasIniciales = [],
		puedeVender = true,
		onGuardado,
		pedido = null,
		onPedidoCargado
	}: Props = $props();

	const RESALTADO_MS = 1200;
	const modo = $derived(venta ? 'edicion' : 'nueva');

	const checkoutInicial = (base?: VentaDetalle | null): VentaCheckoutValues => ({
		canal: base?.canal ?? VENTA_CANAL.TIENDA,
		referencia: base?.referencia ?? '',
		cliente_telefono: base?.cliente_telefono ?? '',
		descuento: base?.descuento ? String(base.descuento) : '0',
		nota: base?.nota ?? '',
		pagos: [pagoInicial()]
	});

	// Un borrador de antes de los pagos mixtos trae `metodo_pago` y no `pagos`: se queda solo con lo
	// que sigue existiendo
	function restaurarCheckout(guardado: Partial<VentaCheckoutValues>): VentaCheckoutValues {
		const base = checkoutInicial();
		return {
			canal: guardado.canal ?? base.canal,
			referencia: guardado.referencia ?? base.referencia,
			cliente_telefono: guardado.cliente_telefono ?? base.cliente_telefono,
			descuento: guardado.descuento ?? base.descuento,
			nota: guardado.nota ?? base.nota,
			pagos: Array.isArray(guardado.pagos) && guardado.pagos.length ? guardado.pagos : base.pagos
		};
	}

	// ── Carrito ───────────────────────────────────────────────────────────────────────────────
	// svelte-ignore state_referenced_locally
	let lineas = $state<CarritoLinea[]>(lineasIniciales);
	// svelte-ignore state_referenced_locally
	let checkout = $state<VentaCheckoutValues>(checkoutInicial(venta));
	let recalcular = $state(false);
	let erroresCheckout = $state<Record<string, string>>({});
	let submitError = $state('');
	let submitting = $state<CarritoAccion | null>(null);
	let resaltada = $state<string | null>(null);
	let resaltadoTimer: ReturnType<typeof setTimeout> | undefined;

	// Solo en un pedido guardado: las prendas nuevas entran con el precio de hoy
	const mostrarRecalcular = $derived(!!venta && hayPreciosDistintos(lineas));
	const totales = $derived(
		calcularTotales(lineas, parseMonto(checkout.descuento) ?? 0, recalcular)
	);
	const enCarrito = $derived(new Map(lineas.map((linea) => [linea.sku_id, linea.cantidad])));

	// ── Borrador (solo venta nueva): se restaura en silencio al volver ───────────────────────
	let borradorListo = $state(false);

	let aviso = $state<CajaAviso | null>(null);
	let cargandoPedido = $state(false);
	let buscador = $state<ReturnType<typeof VentaBuscador>>();
	let scannerOpen = $state(false);
	const puedeEscanear = soportaEscaneoCamara();

	// ── Diálogos ──────────────────────────────────────────────────────────────────────────────
	let carritoAbierto = $state(false);
	let ventaRegistrada = $state<VentaDetalle | null>(null);
	let cambioRegistrado = $state<number | null>(null);

	// Cada búsqueda trae el stock y el precio más recientes: el carrito se queda con ellos
	function handleResultados(skus: SkuInventario[]) {
		lineas = sincronizarLineas(lineas, skus);
	}

	function resaltar(skuId: string) {
		clearTimeout(resaltadoTimer);
		resaltada = skuId;
		resaltadoTimer = setTimeout(() => (resaltada = null), RESALTADO_MS);
	}

	function agregar(sku: SkuInventario) {
		if (submitting) return;
		const result = agregarAlCarrito(lineas, sku);
		if (!result.ok) {
			aviso = { tipo: 'error', texto: result.error };
			return;
		}
		lineas = result.lineas;
		submitError = '';
		aviso = {
			tipo: 'success',
			texto: `${sku.producto_nombre} · ${sku.color_nombre} · ${sku.talla_etiqueta} agregado${result.cantidad > 1 ? ` (${result.cantidad})` : ''}.`
		};
		resaltar(sku.id);
	}

	function handleScan(codigo: string) {
		scannerOpen = false;
		buscador?.buscarCodigo(codigo);
	}

	function setCantidad(skuId: string, cantidad: number) {
		lineas = lineas.map((linea) =>
			linea.sku_id === skuId ? { ...linea, cantidad: Math.max(1, Math.trunc(cantidad)) } : linea
		);
	}

	function setDescuento(skuId: string, descuento: string) {
		lineas = lineas.map((linea) =>
			linea.sku_id === skuId ? { ...linea, descuento_unitario: descuento } : linea
		);
	}

	function quitar(skuId: string) {
		lineas = lineas.filter((linea) => linea.sku_id !== skuId);
		submitError = '';
	}

	function reset() {
		// Se conserva el canal: suele repetirse (varios pedidos de WhatsApp seguidos)
		lineas = [];
		checkout = { ...checkoutInicial(), canal: checkout.canal };
		erroresCheckout = {};
		submitError = '';
		aviso = null;
	}

	function vaciar() {
		reset();
		borrarBorradorVenta();
		buscador?.focus();
	}

	async function submit(accion: CarritoAccion) {
		if (submitting || lineas.length === 0) return;
		const cobrar = accion === 'cobrar';
		// Lo que pasa del total en efectivo es el cambio: la API recibe pagos que suman el total
		const liquidacion = liquidarPagos(checkout.pagos, totales.total);
		const result = validateSchemaDeep(
			createVentaCheckoutSchema({ cobrar, subtotal: totales.subtotal, total: totales.total }),
			{ ...$state.snapshot(checkout), pagos: liquidacion.pagos }
		);
		if (!result.success) {
			erroresCheckout = erroresEnPagosOriginales(result.errors, liquidacion.origen);
			return;
		}

		erroresCheckout = {};
		submitError = '';
		submitting = accion;
		const items = toItemsRequest(lineas);
		const cambio = cobrar && liquidacion.cambio > 0 ? liquidacion.cambio : null;

		try {
			if (!venta) {
				// Con pagos queda cobrada (CONFIRMADA); sin pagos, pedido pendiente
				const creada = await ventaService.create({ ...result.data, items });
				borrarBorradorVenta();
				reset();
				carritoAbierto = false;
				cambioRegistrado = cambio;
				ventaRegistrada = creada;
				// Lo que muestra la búsqueda abierta pasa a tener el stock ya descontado
				if (cobrar) buscador?.refrescar();
				return;
			}

			// Editar solo guarda: el pedido sigue PENDIENTE y se cobra desde su detalle
			// eslint-disable-next-line @typescript-eslint/no-unused-vars
			const { pagos, ...datos } = result.data;
			const actualizada = await ventaService.replaceItems(venta.id, {
				...datos,
				items,
				...(recalcular && mostrarRecalcular && { recalcular_precios: true })
			});
			onGuardado?.(actualizada);
		} catch (error) {
			const fieldErrors = errorService.getFieldErrors(error);
			erroresCheckout = erroresEnPagosOriginales(
				Object.fromEntries(
					Object.entries(fieldErrors).filter(([field]) => field.split('.')[0] in checkout)
				),
				liquidacion.origen
			);
			submitError = errorService.getMessage(error);
			// Sin stock suficiente: se refresca la búsqueda para mostrar lo disponible
			if (error instanceof AppError && error.status === 409) buscador?.refrescar();
		} finally {
			submitting = null;
		}
	}

	// Pedido de WhatsApp: se suma al carrito como si cada prenda se buscara y agregara a mano
	async function cargarPedidoEnlace(entrante: PedidoParseado) {
		checkout = { ...checkout, canal: VENTA_CANAL.WHATSAPP };
		if (entrante.items.length === 0) {
			aviso = { tipo: 'error', texto: 'El enlace del pedido no trae productos válidos.' };
			onPedidoCargado?.();
			return;
		}

		cargandoPedido = true;
		try {
			const response = await skuService.inventario({
				ids: entrante.items.map((item) => item.sku_id),
				per_page: 100
			});
			const cargado = cargarPedido(lineas, response.data, entrante.items);
			lineas = cargado.lineas;
			aviso = avisoPedido(cargado, entrante.descartados);
			submitError = '';
			// Recién ahora se quita del enlace: si la carga falla, recargar la página lo reintenta
			onPedidoCargado?.();
		} catch (error) {
			aviso = {
				tipo: 'error',
				texto: `No se pudo cargar el pedido de WhatsApp. ${errorService.getMessage(error)}`
			};
		} finally {
			cargandoPedido = false;
		}
	}

	function nuevaVenta() {
		ventaRegistrada = null;
		cambioRegistrado = null;
		buscador?.focus();
	}

	// Los errores del cobro se borran al corregir los datos
	$effect(() => {
		JSON.stringify(checkout);
		untrack(() => {
			if (Object.keys(erroresCheckout).length > 0) erroresCheckout = {};
		});
	});

	// Guarda la venta en curso para recuperarla si se recarga o se cierra la pestaña
	$effect(() => {
		if (venta || !borradorListo) return;
		guardarBorradorVenta({
			lineas: $state.snapshot(lineas),
			checkout: $state.snapshot(checkout)
		});
	});

	// Al pasar a escritorio el carrito ya está a la vista: se cierra la hoja
	$effect(() => {
		const query = window.matchMedia('(min-width: 1024px)');
		const handleChange = () => {
			if (query.matches) carritoAbierto = false;
		};
		query.addEventListener('change', handleChange);
		return () => query.removeEventListener('change', handleChange);
	});

	onMount(() => {
		if (!venta) {
			const borrador = leerBorradorVenta();
			if (borrador) {
				lineas = borrador.lineas;
				checkout = restaurarCheckout(borrador.checkout);
			}
			borradorListo = true;
			if (pedido && puedeVender) void cargarPedidoEnlace(pedido);
		}
	});

	onDestroy(() => clearTimeout(resaltadoTimer));
</script>

{#snippet cobro(enHoja: boolean)}
	<VentaCobro
		{lineas}
		bind:checkout
		bind:recalcular
		{modo}
		{mostrarRecalcular}
		errores={erroresCheckout}
		{submitError}
		{submitting}
		puedeCobrar={puedeVender && !venta}
		onSubmit={submit}
		hideHeader={enHoja}
	/>
{/snippet}

<div
	class="pb-24 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-6 lg:pb-0 xl:grid-cols-[minmax(0,1fr)_26rem] 2xl:grid-cols-[minmax(0,1fr)_28rem]"
>
	<div class="min-w-0 space-y-3">
		<VentaBuscador
			bind:this={buscador}
			{enCarrito}
			{aviso}
			disabled={!puedeVender || submitting !== null || cargandoPedido}
			onAgregar={agregar}
			onResultados={handleResultados}
			onAviso={(value) => (aviso = value)}
			onScan={puedeEscanear ? () => (scannerOpen = true) : undefined}
		/>

		<VentaCarrito
			{lineas}
			{modo}
			{recalcular}
			{resaltada}
			disabled={submitting !== null || cargandoPedido}
			onCantidadChange={setCantidad}
			onDescuentoChange={setDescuento}
			onRemove={quitar}
			onVaciar={venta ? undefined : vaciar}
		/>
	</div>

	<!-- Escritorio: los datos del cobro quedan fijos a la derecha mientras se arma el carrito -->
	<aside
		aria-label="Cobro"
		class="sticky top-20 hidden max-h-[calc(100dvh-7.5rem)] flex-col border border-light-one_d bg-light-one lg:flex dark:border-dark-one_d dark:bg-dark-one"
	>
		{@render cobro(false)}
	</aside>
</div>

<!-- Móvil y tablet: barra inferior con el total; el cobro se abre en una hoja -->
<div
	class="fixed inset-x-0 bottom-0 z-20 border-t border-light-one_d bg-light-one px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden dark:border-dark-one_d dark:bg-dark-one"
>
	<button
		type="button"
		onclick={() => (carritoAbierto = true)}
		disabled={lineas.length === 0}
		class="flex h-12 w-full items-center justify-between gap-3 bg-light-three px-4 text-light-one transition-colors active:bg-light-three_d disabled:opacity-50 dark:bg-dark-three dark:text-dark-one"
		aria-label="{venta
			? 'Revisar y guardar'
			: 'Continuar al cobro'}: {totales.unidades} {totales.unidades === 1
			? 'prenda'
			: 'prendas'}, total {formatCurrency(totales.total)}"
	>
		<span class="flex items-center gap-2 font-medium">
			<span class="relative">
				<ShoppingCartIcon class="size-5" />
				{#if totales.unidades > 0}
					<span
						class="absolute -top-2 -right-2.5 inline-flex min-w-4 items-center justify-center bg-light-accent px-1 text-[0.625rem] font-bold text-light-one dark:bg-dark-accent dark:text-dark-one"
					>
						{totales.unidades}
					</span>
				{/if}
			</span>
			<span class="ml-1">{venta ? 'Revisar y guardar' : 'Continuar al cobro'}</span>
		</span>
		<span class="text-lg font-bold tabular-nums">{formatCurrency(totales.total)}</span>
	</button>
</div>

<!-- Pantalla completa: el cobro es largo y tiene su propio scroll y pie fijo con el total -->
<Sheet
	open={carritoAbierto}
	title={venta ? 'Guardar pedido' : 'Cobro'}
	onClose={() => {
		if (!submitting) carritoAbierto = false;
	}}
	dismissible={!submitting}
	fullScreen
	bare
>
	{#if carritoAbierto}
		{@render cobro(true)}
	{/if}
</Sheet>

<VentaScannerModal
	isOpen={scannerOpen}
	onClose={() => (scannerOpen = false)}
	onDetected={handleScan}
/>

<VentaExitoModal venta={ventaRegistrada} cambio={cambioRegistrado} onNuevaVenta={nuevaVenta} />
