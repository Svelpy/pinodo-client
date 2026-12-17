import type { CajaAviso, CarritoLinea, SkuInventario } from '#lib/interfaces/index.ts';
import { lineaDesdeSku } from './venta.utils';

/**
 * Pedido para caja: la tienda agrega al mensaje de WhatsApp un enlace
 * `/panel/ventas?items=SKU_ID:CANTIDAD,SKU_ID:CANTIDAD` que abre la caja con el carrito cargado.
 */

/**
 * Dominio de producción del panel. El enlace de caja siempre apunta aquí, sin importar desde qué
 * despliegue (o vista previa) se armó el pedido ni el valor de PUBLIC_SITE_URL
 */
export const PEDIDO_CAJA_SITE_URL = 'https://pinodo.net';

/** Parámetro de la URL de Ventas con los ítems del pedido */
export const PEDIDO_ITEMS_PARAM = 'items';
/** SKUs distintos que se aceptan de un enlace (lo que la API devuelve en una página) */
export const PEDIDO_MAX_ITEMS = 100;
/** Tope por SKU para que un enlace manipulado no meta cantidades absurdas */
export const PEDIDO_MAX_CANTIDAD = 999;

export interface PedidoItem {
	sku_id: string;
	cantidad: number;
}

export interface PedidoParseado {
	items: PedidoItem[];
	/** Partes del parámetro que no se pudieron leer (id o cantidad inválidos, o sobre el tope) */
	descartados: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CANTIDAD_RE = /^\d{1,6}$/;

/** Valor del parámetro `items`: `id:cantidad` separados por comas, sin codificar */
export function pedidoItemsParam(items: readonly PedidoItem[]): string {
	return items.map((item) => `${item.sku_id}:${item.cantidad}`).join(',');
}

/** Enlace absoluto a la caja con el pedido; `siteUrl` sin barra final (p. ej. https://pinodo.net) */
export function pedidoCajaUrl(siteUrl: string, items: readonly PedidoItem[]): string {
	return `${siteUrl.replace(/\/+$/, '')}/panel/ventas?${PEDIDO_ITEMS_PARAM}=${pedidoItemsParam(items)}`;
}

/**
 * Lee el parámetro `items`. Nunca lanza: lo que no tiene forma de `uuid:entero positivo` se
 * descarta y se cuenta; los ids repetidos se suman. Los ids se normalizan a minúsculas.
 */
export function parsePedidoItems(raw: string | null | undefined): PedidoParseado {
	const cantidades = new Map<string, number>();
	let descartados = 0;

	for (const parte of (raw ?? '').split(',')) {
		const texto = parte.trim();
		if (!texto) continue;
		const [id, cantidadTexto, ...resto] = texto.split(':').map((valor) => valor.trim());
		const cantidad = CANTIDAD_RE.test(cantidadTexto ?? '') ? Number(cantidadTexto) : 0;
		if (resto.length > 0 || !UUID_RE.test(id ?? '') || cantidad < 1) {
			descartados++;
			continue;
		}
		const skuId = id.toLowerCase();
		if (!cantidades.has(skuId) && cantidades.size >= PEDIDO_MAX_ITEMS) {
			descartados++;
			continue;
		}
		cantidades.set(skuId, Math.min(PEDIDO_MAX_CANTIDAD, (cantidades.get(skuId) ?? 0) + cantidad));
	}

	return {
		items: [...cantidades].map(([sku_id, cantidad]) => ({ sku_id, cantidad })),
		descartados
	};
}

export interface PedidoCargado {
	lineas: CarritoLinea[];
	/** Prendas que quedaron en el carrito desde el pedido */
	unidades: number;
	/** Ids que la API no devolvió (producto o SKU eliminado) */
	faltantes: number;
	/** SKUs sin stock: no se agregan */
	agotados: string[];
	/** SKUs que entraron con menos unidades de las pedidas (limitados al stock) */
	limitados: string[];
}

function nombreSku(sku: SkuInventario): string {
	return `${sku.producto_nombre} (${sku.color_nombre}, ${sku.talla_etiqueta})`;
}

/**
 * Suma el pedido al carrito como si cada SKU se hubiera buscado y agregado a mano: si ya está en el
 * carrito suma a su línea (con el stock y precio de hoy) y nunca supera el stock disponible.
 */
export function cargarPedido(
	lineas: readonly CarritoLinea[],
	skus: readonly SkuInventario[],
	items: readonly PedidoItem[]
): PedidoCargado {
	const porId = new Map(skus.map((sku) => [sku.id.toLowerCase(), sku]));
	let result = [...lineas];
	let unidades = 0;
	let faltantes = 0;
	const agotados: string[] = [];
	const limitados: string[] = [];

	for (const item of items) {
		const sku = porId.get(item.sku_id);
		if (!sku) {
			faltantes++;
			continue;
		}
		const stock = Math.max(0, sku.stock.cantidad);
		const existente = result.find((linea) => linea.sku_id === sku.id);
		const previa = existente?.cantidad ?? 0;
		if (stock <= previa) {
			// Sin stock o ya está todo lo disponible en el carrito
			if (stock === 0) agotados.push(nombreSku(sku));
			else limitados.push(nombreSku(sku));
			continue;
		}
		const cantidad = Math.min(stock, previa + item.cantidad);
		if (cantidad < previa + item.cantidad) limitados.push(nombreSku(sku));
		unidades += cantidad - previa;
		result = existente
			? result.map((linea) =>
					linea.sku_id === sku.id
						? { ...linea, cantidad, stock, precio_actual: sku.precio_vigente }
						: linea
				)
			: [...result, lineaDesdeSku(sku, cantidad)];
	}

	return { lineas: result, unidades, faltantes, agotados, limitados };
}

/** Aviso para la caja tras cargar el pedido; error si algo del pedido no entró completo */
export function avisoPedido(cargado: PedidoCargado, descartados = 0): CajaAviso {
	const partes: string[] = [];
	if (cargado.unidades > 0) {
		partes.push(
			`Pedido de WhatsApp cargado: ${cargado.unidades} ${cargado.unidades === 1 ? 'prenda' : 'prendas'}.`
		);
	}
	if (cargado.faltantes > 0 || descartados > 0) {
		partes.push('Algunos productos del pedido ya no están disponibles.');
	}
	if (cargado.agotados.length > 0) partes.push(`Agotado: ${cargado.agotados.join(', ')}.`);
	if (cargado.limitados.length > 0) {
		partes.push(`Llegaste al stock disponible de ${cargado.limitados.join(', ')}.`);
	}
	if (partes.length === 0) partes.push('El pedido no tiene productos para cargar.');

	const completo =
		cargado.unidades > 0 &&
		cargado.faltantes === 0 &&
		descartados === 0 &&
		cargado.agotados.length === 0 &&
		cargado.limitados.length === 0;
	return { tipo: completo ? 'success' : 'error', texto: partes.join(' ') };
}
