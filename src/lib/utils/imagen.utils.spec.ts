import { describe, expect, it, vi } from 'vitest';
import { IMAGEN_LIMITS } from '#lib/constants/index.ts';
import { ErrorCode } from '#lib/interfaces/index.ts';
import {
	isImagenInvalidaError,
	leerDimensionesImagen,
	validateImagen,
	validateImagenFile,
	validateImagenPixeles
} from './imagen.utils';

const file = (name: string, type: string, size = 1000) => ({ name, type, size });
const MB = 1024 * 1024;

describe('validateImagenFile', () => {
	it('acepta imágenes comunes', () => {
		expect(validateImagenFile(file('a.jpg', 'image/jpeg'))).toBeNull();
		expect(validateImagenFile(file('a.webp', 'image/webp'))).toBeNull();
	});

	it('rechaza SVG por tipo o por extensión', () => {
		expect(validateImagenFile(file('a.svg', 'image/svg+xml'))).toMatch(/SVG/);
		expect(validateImagenFile(file('a.SVG', ''))).toMatch(/SVG/);
		expect(validateImagenFile(file('a.svgz', 'image/png'))).toMatch(/SVG/);
	});

	it('rechaza lo que no es una imagen', () => {
		expect(validateImagenFile(file('a.pdf', 'application/pdf'))).toMatch(/imagen/);
	});

	it('el límite es de 10 MB', () => {
		expect(IMAGEN_LIMITS.MAX_BYTES).toBe(10 * MB);
	});

	it('acepta exactamente 10 MB y rechaza un byte más', () => {
		const ok = file('a.png', 'image/png', IMAGEN_LIMITS.MAX_BYTES);
		const big = file('a.png', 'image/png', IMAGEN_LIMITS.MAX_BYTES + 1);
		expect(validateImagenFile(ok)).toBeNull();
		expect(validateImagenFile(big)).toBe('La imagen pesa 10.1 MB y el máximo es 10 MB.');
	});

	it('dice cuánto pesa la imagen, con el mismo formato que la API', () => {
		const big = file('a.jpg', 'image/jpeg', Math.round(11.2 * MB));
		expect(validateImagenFile(big)).toBe('La imagen pesa 11.2 MB y el máximo es 10 MB.');
	});
});

describe('validateImagenPixeles', () => {
	it('acepta hasta 25 megapíxeles', () => {
		expect(validateImagenPixeles({ width: 5000, height: 5000 })).toBeNull();
		expect(validateImagenPixeles({ width: 1080, height: 1350 })).toBeNull();
	});

	it('rechaza más de 25 megapíxeles e indica las dimensiones', () => {
		expect(validateImagenPixeles({ width: 6000, height: 5000 })).toBe(
			'La imagen tiene 30.0 megapíxeles (6000 × 5000) y el máximo es 25.'
		);
	});

	it('un píxel por encima del límite no se redondea al máximo', () => {
		expect(validateImagenPixeles({ width: 5001, height: 5000 })).toMatch(/25\.1 megapíxeles/);
	});
});

describe('validateImagen', () => {
	const jpg = (size = 1000) => new File([new Uint8Array(size)], 'foto.jpg', { type: 'image/jpeg' });

	it('no lee las dimensiones si el archivo ya no es válido', async () => {
		const leer = vi.fn();
		const svg = new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' });
		await expect(validateImagen(svg, leer)).resolves.toMatch(/SVG/);
		expect(leer).not.toHaveBeenCalled();
	});

	it('rechaza por peso antes de decodificar', async () => {
		const leer = vi.fn();
		await expect(validateImagen(jpg(IMAGEN_LIMITS.MAX_BYTES + 1), leer)).resolves.toMatch(
			/máximo es 10 MB/
		);
		expect(leer).not.toHaveBeenCalled();
	});

	it('rechaza por megapíxeles', async () => {
		const leer = vi.fn().mockResolvedValue({ width: 8000, height: 6000 });
		await expect(validateImagen(jpg(), leer)).resolves.toMatch(/48\.0 megapíxeles/);
		expect(leer).toHaveBeenCalledTimes(1);
	});

	it('acepta una imagen dentro de los límites', async () => {
		const leer = vi.fn().mockResolvedValue({ width: 2000, height: 2000 });
		await expect(validateImagen(jpg(), leer)).resolves.toBeNull();
	});

	it('si el navegador no puede leer las dimensiones, deja decidir a la API', async () => {
		const leer = vi.fn().mockResolvedValue(null);
		await expect(validateImagen(jpg(), leer)).resolves.toBeNull();
	});
});

describe('leerDimensionesImagen', () => {
	it('sin Image (en el servidor) devuelve null', async () => {
		await expect(leerDimensionesImagen(new Blob(['x']))).resolves.toBeNull();
	});

	it('lee naturalWidth y naturalHeight y libera la URL temporal', async () => {
		const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
		vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
		class FakeImage {
			naturalWidth = 640;
			naturalHeight = 480;
			onload: (() => void) | null = null;
			onerror: (() => void) | null = null;
			set src(_: string) {
				queueMicrotask(() => this.onload?.());
			}
		}
		vi.stubGlobal('Image', FakeImage);

		await expect(leerDimensionesImagen(new Blob(['x']))).resolves.toEqual({
			width: 640,
			height: 480
		});
		expect(revoke).toHaveBeenCalledWith('blob:test');

		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('devuelve null si el navegador no sabe abrir el formato', async () => {
		vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
		vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
		class BrokenImage {
			onload: (() => void) | null = null;
			onerror: (() => void) | null = null;
			set src(_: string) {
				queueMicrotask(() => this.onerror?.());
			}
		}
		vi.stubGlobal('Image', BrokenImage);

		await expect(leerDimensionesImagen(new Blob(['x']))).resolves.toBeNull();

		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});
});

describe('isImagenInvalidaError', () => {
	it('reconoce el código INVALID_IMAGE de la API', () => {
		expect(isImagenInvalidaError({ code: ErrorCode.INVALID_IMAGE, message: 'x' })).toBe(true);
		expect(isImagenInvalidaError({ code: 'INVALID_IMAGE' })).toBe(true);
	});

	it('cualquier otro error se puede reintentar', () => {
		expect(isImagenInvalidaError({ code: ErrorCode.NETWORK_ERROR })).toBe(false);
		expect(isImagenInvalidaError(new Error('x'))).toBe(false);
		expect(isImagenInvalidaError(null)).toBe(false);
	});
});
