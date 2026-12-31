/**
 * Marca de la plataforma (PINODO): panel, login y respaldo cuando la API no responde.
 * Los datos de la tienda (nombre, descripción, logo, redes) salen de `GET /tienda/config`.
 */
/**
 * Dominio de producción (panel y tienda pública). Los enlaces que salen del panel hacia afuera
 * (pedido para caja, compartir un producto) apuntan siempre aquí, sin importar desde qué despliegue
 * o vista previa se armaron ni el valor de PUBLIC_SITE_URL
 */
export const PINODO_SITE_URL = 'https://pinodo.net';

export const APP_SITE_CONFIG = {
	APP_NAME: 'PINODO',
	APP_TWITTER_HANDLE: '@pinodoapp',
	DEFAULT_OG_IMAGE: '/images/logo_app.webp'
};
