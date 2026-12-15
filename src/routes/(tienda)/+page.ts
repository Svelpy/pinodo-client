import { productosEscaparate } from '#lib/utils/index.ts';
import type { PageLoad } from './$types';
import { cargarCatalogo } from './catalogo';

// Home: todo el catálogo visible, novedades primero
export const load: PageLoad = async ({ fetch, url }) => {
	const catalogo = await cargarCatalogo(fetch, url, {});
	// Portada a pantalla completa (la pinta el layout) solo en la home limpia: con filtros, orden o
	// ?page=n se ve el listado tal cual. Sale de los productos ya cargados: sin peticiones extra
	const portada = url.search === '' ? productosEscaparate(catalogo.productos.data) : [];
	return { ...catalogo, portada };
};
