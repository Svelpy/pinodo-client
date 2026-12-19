import { describe, expect, it } from 'vitest';
import type { CarritoLinea, SkuInventario } from '#lib/interfaces/index.ts';
import {
	avisoPedido,
	cargarPedido,
	PEDIDO_CAJA_SITE_URL,
	PEDIDO_MAX_CANTIDAD,
	PEDIDO_MAX_ITEMS,
	parsePedidoItems,
	pedidoCajaUrl
} from './pedidoCaja.utils';
import { lineaDesdeSku } from './venta.utils';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';

function sku(overrides: Partial<SkuInventario> = {}): SkuInventario {
	return {
		id: A,
		producto_color_id: 'pc1',
		talla_id: 't1',
		codigo_barras: '8412345678905',
		is_visible: true,
		precio: { normal: 29.95, rebajado: 19.95, rebaja_hasta: '2026-12-31' },
		stock: { cantidad: 3, minimo: 1, actualizado: '2026-10-29T15:00:00Z' },
		created_at: '',
		updated_at: '',
		precio_vigente: 19.95,
		producto_id: 'p1',
		producto_nombre: 'Camisa Oxford',
		color_id: 'c1',
		color_nombre: 'Azul marino',
		color_codigo_hex: '#1E3A8A',
		talla_etiqueta: 'M',
		...overrides
	};
}

const cantidades = (lineas: CarritoLinea[]) => lineas.map((l) => [l.sku_id, l.cantidad]);

describe('pedidoCajaUrl', () => {
	it('el enlace de caja de la tienda apunta al panel de producción', () => {
		expect(PEDIDO_CAJA_SITE_URL).toBe('https://pinodo.net');
		expect(pedidoCajaUrl(PEDIDO_CAJA_SITE_URL, [{ sku_id: A, cantidad: 1 }])).toBe(
			`https://pinodo.net/panel/ventas?items=${A}:1`
		);
	});

	it('arma el enlace a Ventas con id:cantidad separados por comas', () => {
		expect(
			pedidoCajaUrl('https://pinodo.net/', [
				{ sku_id: A, cantidad: 2 },
				{ sku_id: B, cantidad: 1 }
			])
		).toBe(`https://pinodo.net/panel/ventas?items=${A}:2,${B}:1`);
	});

	it('se lee de vuelta con parsePedidoItems', () => {
		const url = new URL(pedidoCajaUrl('https://pinodo.net', [{ sku_id: A, cantidad: 4 }]));
		expect(parsePedidoItems(url.searchParams.get('items'))).toEqual({
			items: [{ sku_id: A, cantidad: 4 }],
			descartados: 0
		});
	});
});

describe('parsePedidoItems', () => {
	it('lee pares id:cantidad, ignora espacios y normaliza a minúsculas', () => {
		expect(parsePedidoItems(` ${A}:2 , ${B.toUpperCase()}:1 `)).toEqual({
			items: [
				{ sku_id: A, cantidad: 2 },
				{ sku_id: B, cantidad: 1 }
			],
			descartados: 0
		});
	});

	it('suma los ids repetidos', () => {
		expect(parsePedidoItems(`${A}:2,${B}:1,${A}:3`).items).toEqual([
			{ sku_id: A, cantidad: 5 },
			{ sku_id: B, cantidad: 1 }
		]);
	});

	it.each([
		['id que no es UUID', `abc:2,${B}:1`],
		['cantidad cero', `${A}:0,${B}:1`],
		['cantidad negativa', `${A}:-1,${B}:1`],
		['cantidad decimal', `${A}:1.5,${B}:1`],
		['cantidad con texto', `${A}:2x,${B}:1`],
		['sin cantidad', `${A},${B}:1`],
		['partes de más', `${A}:1:9,${B}:1`]
	])('descarta %s y conserva el resto', (_, raw) => {
		expect(parsePedidoItems(raw)).toEqual({ items: [{ sku_id: B, cantidad: 1 }], descartados: 1 });
	});

	it('no rompe con valores vacíos o basura', () => {
		expect(parsePedidoItems(null)).toEqual({ items: [], descartados: 0 });
		expect(parsePedidoItems('')).toEqual({ items: [], descartados: 0 });
		expect(parsePedidoItems(',,,')).toEqual({ items: [], descartados: 0 });
		expect(parsePedidoItems('<script>:1')).toEqual({ items: [], descartados: 1 });
	});

	it('limita la cantidad por SKU y la cantidad de SKUs', () => {
		expect(parsePedidoItems(`${A}:999999,${A}:5`).items).toEqual([
			{ sku_id: A, cantidad: PEDIDO_MAX_CANTIDAD }
		]);
		const ids = Array.from(
			{ length: PEDIDO_MAX_ITEMS + 2 },
			(_, i) => `${String(i).padStart(8, '0')}-0000-4000-8000-000000000000:1`
		);
		const result = parsePedidoItems(ids.join(','));
		expect(result.items).toHaveLength(PEDIDO_MAX_ITEMS);
		expect(result.descartados).toBe(2);
	});
});

describe('cargarPedido', () => {
	it('agrega cada SKU con su cantidad, con el precio y stock de hoy', () => {
		const result = cargarPedido(
			[],
			[sku(), sku({ id: B, talla_etiqueta: 'L', stock: { ...sku().stock, cantidad: 10 } })],
			[
				{ sku_id: A, cantidad: 2 },
				{ sku_id: B, cantidad: 1 }
			]
		);
		expect(cantidades(result.lineas)).toEqual([
			[A, 2],
			[B, 1]
		]);
		expect(result.lineas[0]).toMatchObject({ precio_unitario: 19.95, stock: 3 });
		expect(result).toMatchObject({ unidades: 3, faltantes: 0, agotados: [], limitados: [] });
	});

	it('limita al stock disponible', () => {
		const result = cargarPedido([], [sku()], [{ sku_id: A, cantidad: 5 }]);
		expect(cantidades(result.lineas)).toEqual([[A, 3]]);
		expect(result.unidades).toBe(3);
		expect(result.limitados).toEqual(['Camisa Oxford (Azul marino, M)']);
	});

	it('suma a la línea que ya estaba en el carrito sin pasar el stock', () => {
		const result = cargarPedido(
			[lineaDesdeSku(sku({ stock: { ...sku().stock, cantidad: 9 } }), 2)],
			[sku()],
			[{ sku_id: A, cantidad: 2 }]
		);
		expect(cantidades(result.lineas)).toEqual([[A, 3]]);
		expect(result.lineas[0].stock).toBe(3);
		expect(result.unidades).toBe(1);
		expect(result.limitados).toHaveLength(1);
	});

	it('cuenta los ids que la API no devolvió y no agrega los agotados', () => {
		const result = cargarPedido(
			[],
			[sku(), sku({ id: B, stock: { ...sku().stock, cantidad: 0 } })],
			[
				{ sku_id: A, cantidad: 1 },
				{ sku_id: B, cantidad: 1 },
				{ sku_id: C, cantidad: 1 }
			]
		);
		expect(cantidades(result.lineas)).toEqual([[A, 1]]);
		expect(result.faltantes).toBe(1);
		expect(result.agotados).toHaveLength(1);
	});

	it('acepta ids de la API en mayúsculas', () => {
		const result = cargarPedido([], [sku({ id: A.toUpperCase() })], [{ sku_id: A, cantidad: 1 }]);
		expect(result.unidades).toBe(1);
	});
});

describe('avisoPedido', () => {
	const base = { lineas: [], unidades: 3, faltantes: 0, agotados: [], limitados: [] };

	it('confirma el pedido completo', () => {
		expect(avisoPedido(base)).toEqual({
			tipo: 'success',
			texto: 'Pedido de WhatsApp cargado: 3 prendas.'
		});
	});

	it('avisa si faltan productos', () => {
		const aviso = avisoPedido({ ...base, faltantes: 1 });
		expect(aviso.tipo).toBe('error');
		expect(aviso.texto).toContain('Algunos productos del pedido ya no están disponibles.');
		expect(avisoPedido(base, 1).texto).toContain('ya no están disponibles');
	});

	it('avisa lo agotado y lo limitado al stock', () => {
		const aviso = avisoPedido({
			...base,
			agotados: ['Camisa (Azul, M)'],
			limitados: ['Polo (Rojo, S)']
		});
		expect(aviso.tipo).toBe('error');
		expect(aviso.texto).toContain('Agotado: Camisa (Azul, M).');
		expect(aviso.texto).toContain('Llegaste al stock disponible de Polo (Rojo, S).');
	});
});
