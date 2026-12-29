import type { HandleClientError } from '@sveltejs/kit/hooks';

// Fallo al descargar un JS o CSS de la app (cada navegador lo redacta a su manera)
const DESCARGA_FALLIDA =
	/dynamically imported module|importing a module script failed|unable to preload css/i;

/**
 * Errores inesperados en el navegador: en vez de "Internal Error", un aviso en español que muestra
 * la página de error. Los errores propios (`error()`) y los de SvelteKit (404…) se dejan como están.
 */
export const handleError: HandleClientError = ({ kind, error }) => {
	if (kind !== 'unknown') return;

	console.error(error);

	const detalle = error instanceof Error ? error.message : String(error);
	return {
		message: DESCARGA_FALLIDA.test(detalle)
			? 'No se pudo cargar una parte de la aplicación. Revisa tu conexión y vuelve a intentarlo.'
			: 'Ocurrió un error inesperado. Vuelve a intentarlo en unos minutos.'
	};
};
