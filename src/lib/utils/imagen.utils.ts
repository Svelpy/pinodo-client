import { IMAGEN_LIMITS } from '#lib/constants/index.ts';
import { ErrorCode } from '#lib/interfaces/index.ts';

const BYTES_POR_MB = 1024 * 1024;
const MAX_MB = IMAGEN_LIMITS.MAX_BYTES / BYTES_POR_MB;
const MAX_MEGAPIXELES = IMAGEN_LIMITS.MAX_PIXELES / 1_000_000;

export interface ImagenDimensiones {
	width: number;
	height: number;
}

/** Redondea hacia arriba a un decimal: 10.01 MB se muestra como 10.1, nunca como el máximo */
const unDecimal = (value: number) => (Math.ceil(value * 10) / 10).toFixed(1);

/**
 * Comprueba en el navegador, sin leer el archivo, lo que la API rechazaría después: que sea una
 * imagen, que no sea SVG y que no pese más de 10 MB. Devuelve el mensaje de error, o `null` si el
 * archivo es válido. Los megapíxeles necesitan decodificar la imagen: ver `validateImagen`.
 */
export function validateImagenFile(file: Pick<File, 'name' | 'size' | 'type'>): string | null {
	const isSvg = file.type === 'image/svg+xml' || /\.svgz?$/i.test(file.name);
	if (isSvg) return 'No se admiten imágenes SVG.';
	if (!file.type.startsWith('image/')) return 'El archivo debe ser una imagen.';
	if (file.size > IMAGEN_LIMITS.MAX_BYTES) {
		return `La imagen pesa ${unDecimal(file.size / BYTES_POR_MB)} MB y el máximo es ${MAX_MB} MB.`;
	}
	return null;
}

/** Comprueba que la imagen no pase de 25 megapíxeles (ancho × alto) */
export function validateImagenPixeles({ width, height }: ImagenDimensiones): string | null {
	const pixeles = width * height;
	if (pixeles <= IMAGEN_LIMITS.MAX_PIXELES) return null;
	return (
		`La imagen tiene ${unDecimal(pixeles / 1_000_000)} megapíxeles (${width} × ${height}) ` +
		`y el máximo es ${MAX_MEGAPIXELES}.`
	);
}

/**
 * Lee el ancho y alto de la imagen decodificándola en el navegador. Devuelve `null` si el navegador
 * no sabe abrir el formato (p. ej. HEIC fuera de Safari): entonces decide la API al subirla.
 */
export function leerDimensionesImagen(file: Blob): Promise<ImagenDimensiones | null> {
	if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') {
		return Promise.resolve(null);
	}
	return new Promise((resolve) => {
		const url = URL.createObjectURL(file);
		const img = new Image();
		const done = (result: ImagenDimensiones | null) => {
			URL.revokeObjectURL(url);
			resolve(result);
		};
		img.onload = () =>
			done(img.naturalWidth > 0 ? { width: img.naturalWidth, height: img.naturalHeight } : null);
		img.onerror = () => done(null);
		img.src = url;
	});
}

/**
 * Validación completa antes de subir: tipo, SVG, peso y megapíxeles. Devuelve el mensaje de error,
 * o `null` si la imagen cumple todo (o si no se pudieron leer sus dimensiones).
 * @param leerDimensiones inyectable para los tests
 */
export async function validateImagen(
	file: File,
	leerDimensiones: (file: File) => Promise<ImagenDimensiones | null> = leerDimensionesImagen
): Promise<string | null> {
	const fileError = validateImagenFile(file);
	if (fileError) return fileError;
	const dimensiones = await leerDimensiones(file);
	return dimensiones ? validateImagenPixeles(dimensiones) : null;
}

/**
 * true si la API rechazó la imagen por no cumplir las reglas (reintentar no sirve). `apiPinodo`
 * lanza siempre un `AppError`; se compara el código sin importar servicios desde utils.
 */
export function isImagenInvalidaError(error: unknown): boolean {
	return (
		typeof error === 'object' &&
		error !== null &&
		(error as { code?: unknown }).code === ErrorCode.INVALID_IMAGE
	);
}
