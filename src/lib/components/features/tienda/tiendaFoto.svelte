<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import type { ClassValue } from 'svelte/elements';
	import { img, imgPlaceholder, imgSrcset, type CloudinaryPreset } from '#lib/utils/index.ts';

	interface Props {
		/** URL original (Cloudinary u otra; fuera de Cloudinary se usa tal cual) */
		url: string;
		/** Preset de la vista: define recorte, calidad y formato (ver `CLOUDINARY_PRESETS`) */
		preset: CloudinaryPreset;
		/** Anchos del `srcset` (el navegador elige según `sizes` y la densidad de la pantalla) */
		anchos: readonly number[];
		/** Ancho con el que se muestra la imagen en cada pantalla */
		sizes: string;
		alt: string;
		/**
		 * Imagen sobre el pliegue o principal de la página (LCP): se pide enseguida y con prioridad
		 * alta. El resto se carga en diferido al acercarse a la pantalla.
		 */
		prioridad?: boolean;
		/** Muestra de fondo la versión borrosa de 40 px mientras carga (solo con Cloudinary) */
		placeholder?: boolean;
		class?: ClassValue;
	}

	let {
		url,
		preset,
		anchos,
		sizes,
		alt,
		prioridad = false,
		placeholder = false,
		class: className
	}: Props = $props();

	let cargada = $state(false);

	const fondo = $derived(placeholder && !cargada ? imgPlaceholder(url) : null);

	// Al cargar se quita el fondo borroso: si la foto tiene transparencias no debe verse detrás.
	// Con SSR la imagen puede terminar de cargar antes de hidratar, por eso se mira `complete`
	const vigilarCarga: Attachment<HTMLImageElement> = (nodo) => {
		if (nodo.complete && nodo.naturalWidth > 0) {
			cargada = true;
			return;
		}
		const listo = () => (cargada = true);
		nodo.addEventListener('load', listo, { once: true });
		return () => nodo.removeEventListener('load', listo);
	};
</script>

<img
	src={img(url, preset)}
	srcset={imgSrcset(url, preset, anchos)}
	{sizes}
	{alt}
	loading={prioridad ? 'eager' : 'lazy'}
	fetchpriority={prioridad ? 'high' : 'auto'}
	decoding="async"
	class={[className, fondo && 'bg-cover bg-center']}
	style:background-image={fondo ? `url("${fondo.replaceAll('"', '%22')}")` : undefined}
	{@attach vigilarCarga}
/>
