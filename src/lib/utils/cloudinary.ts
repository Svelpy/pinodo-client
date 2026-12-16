// ── Imágenes de Cloudinary: transformaciones por vista ────────────────────────────────────────

/**
 * Presets de transformación de Cloudinary según dónde se muestra la imagen. Cloudinary los aplica
 * al servir la imagen (no cambian el archivo guardado):
 * - `miniatura`: recorte 3:4 centrado en lo importante (`g_auto`), 400 px de ancho.
 * - `catalogo`: sin recorte, hasta 800 px de ancho.
 * - `detalle`: sin recorte, hasta 1600 px, con la mejor calidad.
 * - `zoom`: sin recorte, hasta 2400 px, para ver la fibra de la tela.
 * - `placeholder`: 40 px y desenfocada, para mostrar mientras carga la imagen real.
 * `f_auto` entrega el formato más liviano que acepte el navegador (AVIF, WebP…).
 */
export const CLOUDINARY_PRESETS = {
	miniatura: 'c_fill,g_auto,ar_3:4,w_400/q_auto/f_auto',
	catalogo: 'c_limit,w_800/q_auto/f_auto',
	detalle: 'c_limit,w_1600/q_auto:best/f_auto',
	zoom: 'c_limit,w_2400/q_auto:best/f_auto',
	placeholder: 'w_40,e_blur:1000,q_auto:low/f_auto'
} as const;

export type CloudinaryPreset = keyof typeof CLOUDINARY_PRESETS;

const UPLOAD_MARKER = '/image/upload/';

/**
 * Inserta una transformación en una URL de Cloudinary (`res.cloudinary.com/…/image/upload/…`).
 * Devuelve `null` si la URL no es de Cloudinary, no tiene `/image/upload/` o ya trae una
 * transformación (no se encadena otra encima).
 */
export function cloudinaryTransform(url: string, transform: string): string | null {
	const index = url.indexOf(UPLOAD_MARKER);
	if (index === -1 || !url.includes('res.cloudinary.com')) return null;
	const rest = url.slice(index + UPLOAD_MARKER.length);
	// Ya transformada (p. ej. "w_400,c_fill/..."): no se toca
	if (/^[a-z]{1,3}_[^/]*\//.test(rest)) return null;
	return `${url.slice(0, index + UPLOAD_MARKER.length)}${transform}/${rest}`;
}

/**
 * URL de la imagen con el preset de la vista. Las URLs que no son de Cloudinary (o ya vienen
 * transformadas) se devuelven tal cual, así que siempre se puede usar en `src`.
 * @example img(producto.resumen.portada_url, 'miniatura')
 */
export function img(url: string, preset: CloudinaryPreset): string;
export function img(url: string | null | undefined, preset: CloudinaryPreset): string | null;
export function img(url: string | null | undefined, preset: CloudinaryPreset): string | null {
	if (!url) return null;
	return cloudinaryTransform(url, CLOUDINARY_PRESETS[preset]) ?? url;
}
