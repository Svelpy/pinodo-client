import { describe, expect, it } from 'vitest';
import { CLOUDINARY_PRESETS, cloudinaryTransform, img } from './cloudinary';

const BASE = 'https://res.cloudinary.com/demo/image/upload';
const URL_PRODUCTO = `${BASE}/v1712345678/productos/pendientes/abc123.jpg`;

describe('img', () => {
	it('inserta cada preset justo después de /image/upload/', () => {
		for (const [preset, transform] of Object.entries(CLOUDINARY_PRESETS)) {
			expect(img(URL_PRODUCTO, preset as keyof typeof CLOUDINARY_PRESETS)).toBe(
				`${BASE}/${transform}/v1712345678/productos/pendientes/abc123.jpg`
			);
		}
	});

	it('miniatura recorta a 3:4 con 400 px de ancho', () => {
		expect(img(URL_PRODUCTO, 'miniatura')).toBe(
			`${BASE}/c_fill,g_auto,ar_3:4,w_400/q_auto/f_auto/v1712345678/productos/pendientes/abc123.jpg`
		);
	});

	it('funciona con URLs sin versión', () => {
		expect(img(`${BASE}/productos/x.png`, 'catalogo')).toBe(
			`${BASE}/c_limit,w_800/q_auto/f_auto/productos/x.png`
		);
	});

	it('no toca URLs que no son de Cloudinary', () => {
		const otra = 'https://cdn.ejemplo.com/image/upload/foto.jpg';
		expect(img(otra, 'detalle')).toBe(otra);
		expect(img('blob:http://localhost/123', 'miniatura')).toBe('blob:http://localhost/123');
	});

	it('no toca URLs de Cloudinary sin /image/upload/', () => {
		const video = 'https://res.cloudinary.com/demo/video/upload/v1/clip.mp4';
		const fetch = 'https://res.cloudinary.com/demo/image/fetch/https://x.com/a.jpg';
		expect(img(video, 'zoom')).toBe(video);
		expect(img(fetch, 'zoom')).toBe(fetch);
	});

	it('no encadena otro preset sobre una URL ya transformada', () => {
		const transformada = img(URL_PRODUCTO, 'catalogo');
		expect(img(transformada, 'miniatura')).toBe(transformada);
	});

	it('sin URL devuelve null', () => {
		expect(img(null, 'miniatura')).toBeNull();
		expect(img(undefined, 'miniatura')).toBeNull();
		expect(img('', 'miniatura')).toBeNull();
	});
});

describe('cloudinaryTransform', () => {
	it('devuelve null cuando no aplica, para que quien llama decida', () => {
		expect(cloudinaryTransform('https://ejemplo.com/a.jpg', 'w_10')).toBeNull();
		expect(cloudinaryTransform(`${BASE}/w_10/a.jpg`, 'w_20')).toBeNull();
		expect(cloudinaryTransform(`${BASE}/a.jpg`, 'w_20')).toBe(`${BASE}/w_20/a.jpg`);
	});
});
