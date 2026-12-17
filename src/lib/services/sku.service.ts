import { apiPinodo } from '#lib/config/index.ts';
import type {
	ListInventarioParams,
	PaginatedResponse,
	SkuInventario,
	SugerirCodigoBarrasResponse
} from '#lib/interfaces/index.ts';
import { buildPaginationQuery } from '#lib/utils/index.ts';

/** SKUs (`/skus/`) */
class SkuService {
	/**
	 * SKUs activos con su producto, color, talla y `precio_vigente`, ordenados por producto, color y
	 * talla. `codigo_barras` es coincidencia exacta (escáner); `nombre`, parcial en el producto.
	 */
	async inventario({
		ids,
		codigo_barras,
		nombre,
		producto_id,
		color_id,
		talla_id,
		is_visible,
		bajo_minimo,
		sin_codigo_barras,
		en_rebaja,
		...pagination
	}: ListInventarioParams = {}): Promise<PaginatedResponse<SkuInventario>> {
		const query = buildPaginationQuery(pagination);
		for (const id of ids ?? []) query.append('ids', id);
		const codigo = codigo_barras?.trim();
		if (codigo) query.set('codigo_barras', codigo);
		const search = nombre?.trim();
		if (search) query.set('nombre', search);
		if (producto_id) query.set('producto_id', producto_id);
		if (color_id) query.set('color_id', color_id);
		if (talla_id) query.set('talla_id', talla_id);
		const flags = { is_visible, bajo_minimo, sin_codigo_barras, en_rebaja };
		for (const [key, value] of Object.entries(flags)) {
			if (value !== undefined) query.set(key, String(value));
		}
		return apiPinodo.get<PaginatedResponse<SkuInventario>>(`/skus/inventario?${query}`, {
			requireAuth: true
		});
	}

	/**
	 * EAN-13 de uso interno (prefijo GS1 20) que ningún SKU usa, ni eliminado. No lo reserva: se
	 * envía después como `codigo_barras` al crear o editar el SKU.
	 */
	async sugerirCodigoBarras(): Promise<SugerirCodigoBarrasResponse> {
		return apiPinodo.post<SugerirCodigoBarrasResponse>('/skus/sugerir-codigo-barras', undefined, {
			requireAuth: true
		});
	}
}

export const skuService = new SkuService();
