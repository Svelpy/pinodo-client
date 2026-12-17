import { describe, expect, it } from 'vitest';
import {
	CLOUDINARY_PRESETS,
	cloudinaryTransform,
	img,
	imgPlaceholder,
	imgSrcset,
	presetConAncho
} from './cloudinary';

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

describe('presetConAncho', () => {
	it('cambia solo el ancho del preset', () => {
		expect(presetConAncho('miniatura', 800)).toBe('c_fill,g_auto,ar_3:4,w_800/q_auto/f_auto');
		expect(presetConAncho('detalle', 900)).toBe('c_limit,w_900/q_auto:best/f_auto');
		expect(presetConAncho('placeholder', 20)).toBe('w_20,e_blur:1000,q_auto:low/f_auto');
	});

	it('no modifica los presets originales', () => {
		presetConAncho('catalogo', 300);
		expect(CLOUDINARY_PRESETS.catalogo).toBe('c_limit,w_800/q_auto/f_auto');
	});
});

describe('imgSrcset', () => {
	it('arma un candidato por ancho con el recorte y la calidad del preset', () => {
		expect(imgSrcset(URL_PRODUCTO, 'miniatura', [300, 600])).toBe(
			`${BASE}/c_fill,g_auto,ar_3:4,w_300/q_auto/f_auto/v1712345678/productos/pendientes/abc123.jpg 300w, ` +
				`${BASE}/c_fill,g_auto,ar_3:4,w_600/q_auto/f_auto/v1712345678/productos/pendientes/abc123.jpg 600w`
		);
	});

	it('el candidato del ancho del preset coincide con img()', () => {
		const srcset = imgSrcset(URL_PRODUCTO, 'detalle', [1600]);
		expect(srcset).toBe(`${img(URL_PRODUCTO, 'detalle')} 1600w`);
	});

	it('sin srcset fuera de Cloudinary, con URLs ya transformadas o sin anchos', () => {
		expect(imgSrcset('https://cdn.test/a.jpg', 'catalogo', [400])).toBeUndefined();
		expect(imgSrcset(`${BASE}/w_400/a.jpg`, 'catalogo', [400])).toBeUndefined();
		expect(imgSrcset(URL_PRODUCTO, 'catalogo', [])).toBeUndefined();
		expect(imgSrcset(null, 'catalogo', [400])).toBeUndefined();
	});
});

describe('imgPlaceholder', () => {
	it('usa el preset placeholder en Cloudinary', () => {
		expect(imgPlaceholder(URL_PRODUCTO)).toBe(img(URL_PRODUCTO, 'placeholder'));
	});

	it('es null fuera de Cloudinary para no bajar la imagen entera', () => {
		expect(imgPlaceholder('https://cdn.test/a.jpg')).toBeNull();
		expect(imgPlaceholder(`${BASE}/w_400/a.jpg`)).toBeNull();
		expect(imgPlaceholder(undefined)).toBeNull();
	});
});
