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

/**
 * El preset con otro ancho: cambia su `w_` (el recorte, la calidad y el formato no cambian).
 * Sirve para armar un `srcset` que respeta lo que define el preset.
 */
export function presetConAncho(preset: CloudinaryPreset, ancho: number): string {
	return CLOUDINARY_PRESETS[preset].replace(/\bw_\d+/, `w_${Math.round(ancho)}`);
}

/**
 * `srcset` responsivo de una imagen de Cloudinary con el preset de la vista en varios anchos, para
 * que cada pantalla baje solo los píxeles que muestra. `undefined` si la URL no es de Cloudinary
 * (o ya viene transformada): ahí solo sirve el `src`.
 * @example imgSrcset(producto.portada_url, 'miniatura', [300, 400, 600, 800])
 */
export function imgSrcset(
	url: string | null | undefined,
	preset: CloudinaryPreset,
	anchos: readonly number[]
): string | undefined {
	if (!url || anchos.length === 0) return undefined;
	const candidatos: string[] = [];
	for (const ancho of anchos) {
		const transformada = cloudinaryTransform(url, presetConAncho(preset, ancho));
		if (!transformada) return undefined;
		candidatos.push(`${transformada} ${Math.round(ancho)}w`);
	}
	return candidatos.join(', ');
}

/**
 * Versión de 40 px y desenfocada (preset `placeholder`) para mostrar de fondo mientras carga la
 * imagen real. A diferencia de `img`, devuelve `null` fuera de Cloudinary: ahí no hay versión
 * liviana y usar la URL original bajaría la imagen entera dos veces.
 */
export function imgPlaceholder(url: string | null | undefined): string | null {
	if (!url) return null;
	return cloudinaryTransform(url, CLOUDINARY_PRESETS.placeholder);
}
