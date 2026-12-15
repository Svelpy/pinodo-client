<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { fade } from 'svelte/transition';
	import { resolve } from '$app/paths';
	import { ArrowNarrowLeftIcon, ArrowNarrowRightIcon } from '#lib/icons/outline/index.ts';
	import type { TiendaProducto } from '#lib/interfaces/index.ts';
	import {
		duracion,
		imagenSrcset,
		imagenUrl,
		movimientoReducidoActivo,
		slugIdParam
	} from '#lib/utils/index.ts';

	interface Props {
		/** Hasta 6 productos (ver `productosEscaparate`): de a dos en escritorio, de a uno en móvil */
		productos: TiendaProducto[];
		/** Nombre de la tienda: va en grande por encima de las fotos */
		nombre: string;
	}

	let { productos, nombre }: Props = $props();

	/** Tono de la foto debajo de un texto: sobre 'oscuro' el texto va en hueso, si no en marino */
	type Tono = 'claro' | 'oscuro';

	interface TonosVista {
		nombreIzquierda: Tono;
		nombreDerecha: Tono;
		pieIzquierda: Tono;
		pieDerecha: Tono;
		flechaAnterior: Tono;
		flechaSiguiente: Tono;
	}

	/** Tiempo de cada vista en el pase automático (ms) */
	const INTERVALO = 6000;
	/** Recorrido horizontal mínimo (px) para que un gesto táctil cuente como deslizar */
	const UMBRAL_DESLIZAR = 40;
	/** Ancho del nombre en grande (vw) */
	const ANCHO_NOMBRE = 76;
	/** Luminancia media (WCAG) bajo la que el hueso contrasta más que el marino */
	const UMBRAL_OSCURO = 0.19;
	/** Ancho de las miniaturas con las que se mide el tono (~1 KB cada una) */
	const ANCHO_MINIATURA = 48;

	// Desde md, dos fotos lado a lado
	const escritorio = new MediaQuery('min-width: 768px', false);

	let vista = $state(0);
	/** El cliente pasó fotos deslizando: desde ahí manda él y el pase automático se detiene */
	let manual = $state(false);
	let cursorEncima = $state(false);
	let tecladoDentro = $state(false);
	let pestanaVisible = $state(true);
	let enPantalla = $state(true);
	let anchoVentana = $state(0);
	let altoVentana = $state(0);
	let seccion = $state<HTMLElement>();
	/** Ancho del nombre en em (tracking incluido), medido con su fuente ya cargada; 0 hasta entonces */
	let anchoNombreEm = $state(0);
	// Mientras no se mide (o si no se puede medir) se asume foto clara: texto marino
	let tonos = $state<TonosVista>({
		nombreIzquierda: 'claro',
		nombreDerecha: 'claro',
		pieIzquierda: 'claro',
		pieDerecha: 'claro',
		flechaAnterior: 'claro',
		flechaSiguiente: 'claro'
	});

	const total = $derived(productos.length);
	const porVista = $derived(escritorio.current && total > 1 ? 2 : 1);
	const vistas = $derived(Math.ceil(total / porVista));
	const vistaActual = $derived(vista % vistas);
	const primero = $derived((vistaActual * porVista) % total);
	const izquierda = $derived(productos[primero]);
	// Oculta en móvil; con un número impar de productos la última vista repite el primero
	const derecha = $derived(productos[(primero + 1) % total]);
	// Sin controles de pausa: se detiene con el cursor encima, con foco de teclado, con la pestaña
	// oculta, fuera de pantalla o al deslizar; con "reducir movimiento" no pasa solo
	const corriendo = $derived(
		vistas > 1 &&
			!manual &&
			!movimientoReducidoActivo() &&
			!cursorEncima &&
			!tecladoDentro &&
			pestanaVisible &&
			enPantalla
	);
	// La fuente del nombre es proporcional y no es la misma en todos los equipos (font-titular): en
	// el SSR su ancho se estima por letras (a ±5 % en casi todos los nombres) y en el navegador se mide
	const tamanoNombre = $derived.by(() => {
		const anchoEm =
			anchoNombreEm || [...nombre].reduce((suma, letra) => suma + anchoLetra(letra), 0) || 1;
		return `min(16rem, ${(ANCHO_NOMBRE / anchoEm).toFixed(2)}vw)`;
	});

	/** Ancho aproximado (em, con el tracking) de una letra del nombre en Archivo Expanded mayúscula */
	function anchoLetra(letra: string): number {
		if (/[\sií.,'’-]/i.test(letra)) return 0.55;
		if (/[fjlt]/i.test(letra)) return 0.93;
		if (/[mw]/i.test(letra)) return 1.3;
		return 1.13;
	}

	const colorTono = (tono: Tono) => (tono === 'oscuro' ? 'text-dark-two' : 'text-light-three');

	const href = (item: TiendaProducto) =>
		resolve('/(tienda)/[producto=producto]', { producto: slugIdParam(item, 'p') });

	function ir(indice: number) {
		vista = (indice + vistas) % vistas;
	}

	// ── Pase automático ──────────────────────────────────────────────────────────────────────────

	// Tiempo ya mostrado de una vista: tras una pausa se retoma desde ahí, no desde cero.
	// Variables comunes (no $state): la limpieza del efecto no debe leer estado reactivo, que en
	// ese momento todavía puede tener el valor anterior
	let medida = 0;
	let transcurrido = 0;

	$effect(() => {
		const indice = vistaActual;
		if (!corriendo) return;
		if (medida !== indice) {
			medida = indice;
			transcurrido = 0;
		}
		const inicio = performance.now();
		const temporizador = setTimeout(() => ir(indice + 1), INTERVALO - transcurrido);
		return () => {
			clearTimeout(temporizador);
			if (medida === indice) transcurrido += performance.now() - inicio;
		};
	});

	// Fuera de pantalla (bajando al listado) no pasa: al volver sigue donde estaba
	$effect(() => {
		if (!seccion) return;
		const observador = new IntersectionObserver(
			([entrada]) => (enPantalla = entrada.isIntersecting),
			{ threshold: 0.3 }
		);
		observador.observe(seccion);
		return () => observador.disconnect();
	});

	// Precarga las fotos de la vista siguiente para que el cambio no muestre el hueco
	$effect(() => {
		if (vistas < 2) return;
		const siguiente = (((vistaActual + 1) % vistas) * porVista) % total;
		const indices = porVista === 2 ? [siguiente, (siguiente + 1) % total] : [siguiente];
		for (const indice of indices) {
			const url = productos[indice].portada_url;
			if (!url) continue;
			const img = new Image();
			img.sizes = porVista === 2 ? '50vw' : '100vw';
			img.srcset = imagenSrcset(url) ?? '';
			img.src = imagenUrl(url, 1000) ?? url;
		}
	});

	// Mide el nombre cuando termina de cargar su fuente (y otra vez si llega alguna después)
	$effect(() => {
		const texto = seccion?.querySelector('[data-nombre] span');
		if (!texto || !nombre) return;
		const medir = () => {
			const tamano = parseFloat(getComputedStyle(texto).fontSize);
			if (tamano > 0) anchoNombreEm = texto.getBoundingClientRect().width / tamano;
		};
		document.fonts.ready.then(medir);
		document.fonts.addEventListener('loadingdone', medir);
		return () => document.fonts.removeEventListener('loadingdone', medir);
	});

	// ── Tono de las fotos debajo de los textos ───────────────────────────────────────────────────
	// Los textos van en marino sobre foto clara y en hueso sobre foto oscura. Se mide la parte de
	// cada foto que queda justo debajo de cada texto, en una miniatura de Cloudinary (con CORS).

	/** Píxeles de las miniaturas por producto (comunes: no hace falta reactividad) */
	const miniaturas: Record<string, ImageData> = {};
	const pedidas: Record<string, true> = {};
	/** Avisa que llegó una miniatura, para recalcular los tonos */
	let miniaturasListas = $state(0);

	function cargarMiniatura(producto: TiendaProducto) {
		const url = imagenUrl(producto.portada_url, ANCHO_MINIATURA);
		// Fuera de Cloudinary no se mide: habría que bajar la foto entera
		if (!url?.includes(`w_${ANCHO_MINIATURA}`)) return;
		const img = new Image();
		img.crossOrigin = 'anonymous';
		img.onload = () => {
			const lienzo = document.createElement('canvas');
			lienzo.width = img.naturalWidth;
			lienzo.height = img.naturalHeight;
			const contexto = lienzo.getContext('2d', { willReadFrequently: true });
			if (!contexto) return;
			contexto.drawImage(img, 0, 0);
			try {
				miniaturas[producto.id] = contexto.getImageData(0, 0, lienzo.width, lienzo.height);
				miniaturasListas++;
			} catch {
				// Lienzo bloqueado (sin CORS): esa foto queda como clara
			}
		};
		img.src = url;
	}

	$effect(() => {
		for (const producto of productos) {
			if (pedidas[producto.id]) continue;
			pedidas[producto.id] = true;
			cargarMiniatura(producto);
		}
	});

	/** Luminancia relativa (WCAG) de un canal sRGB de 0 a 255 */
	function lineal(canal: number): number {
		const c = canal / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	}

	/**
	 * Tono de la foto de `panel` justo debajo de `elemento`. Sigue el recorte de object-cover: una
	 * foto apaisada en un panel vertical solo muestra su centro, y solo eso cuenta
	 */
	function tonoDebajo(
		elemento: Element | null,
		panel: Element | null,
		producto: TiendaProducto
	): Tono {
		const datos = miniaturas[producto.id];
		if (!elemento || !panel || !datos) return 'claro';
		const p = panel.getBoundingClientRect();
		const e = elemento.getBoundingClientRect();
		const x0 = Math.max(e.left, p.left);
		const x1 = Math.min(e.right, p.right);
		const y0 = Math.max(e.top, p.top);
		const y1 = Math.min(e.bottom, p.bottom);
		if (x1 <= x0 || y1 <= y0) return 'claro';
		const escala = Math.max(p.width / datos.width, p.height / datos.height);
		const origenX = p.left + (p.width - datos.width * escala) / 2;
		const origenY = p.top + (p.height - datos.height * escala) / 2;
		const desdeX = Math.max(0, Math.floor((x0 - origenX) / escala));
		const hastaX = Math.min(datos.width, Math.ceil((x1 - origenX) / escala));
		const desdeY = Math.max(0, Math.floor((y0 - origenY) / escala));
		const hastaY = Math.min(datos.height, Math.ceil((y1 - origenY) / escala));
		let suma = 0;
		let pixeles = 0;
		for (let y = desdeY; y < hastaY; y++) {
			for (let x = desdeX; x < hastaX; x++) {
				const i = (y * datos.width + x) * 4;
				suma +=
					0.2126 * lineal(datos.data[i]) +
					0.7152 * lineal(datos.data[i + 1]) +
					0.0722 * lineal(datos.data[i + 2]);
				pixeles++;
			}
		}
		return pixeles > 0 && suma / pixeles < UMBRAL_OSCURO ? 'oscuro' : 'claro';
	}

	// Recalcula con cada vista, miniatura nueva o cambio de tamaño (los efectos corren con el DOM ya
	// actualizado, así que las posiciones son las de la vista actual)
	$effect(() => {
		const izq = izquierda;
		const der = derecha;
		const dos = porVista === 2;
		// Al medirse, el nombre cambia de tamaño y con él la parte de las fotos que queda debajo
		void tamanoNombre;
		if (!seccion || miniaturasListas === 0 || !anchoVentana || !altoVentana) return;
		const buscar = (selector: string) => seccion?.querySelector(selector) ?? null;
		const panelIzquierdo = buscar('[data-panel="izquierda"]');
		const panelDerecho = buscar('[data-panel="derecha"]');
		const textoNombre = buscar('[data-nombre] span');
		const flechaSiguiente = buscar('[data-flecha="siguiente"]');
		tonos = {
			nombreIzquierda: tonoDebajo(textoNombre, panelIzquierdo, izq),
			nombreDerecha: dos ? tonoDebajo(textoNombre, panelDerecho, der) : 'claro',
			pieIzquierda: tonoDebajo(buscar('[data-panel="izquierda"] [data-pie]'), panelIzquierdo, izq),
			pieDerecha: dos
				? tonoDebajo(buscar('[data-panel="derecha"] [data-pie]'), panelDerecho, der)
				: 'claro',
			flechaAnterior: tonoDebajo(buscar('[data-flecha="anterior"]'), panelIzquierdo, izq),
			flechaSiguiente: dos
				? tonoDebajo(flechaSiguiente, panelDerecho, der)
				: tonoDebajo(flechaSiguiente, panelIzquierdo, izq)
		};
	});

	// ── Gestos y pausas ──────────────────────────────────────────────────────────────────────────

	// Deslizar en pantallas táctiles (touch-action: pan-y deja el scroll vertical al navegador)
	let toque: { x: number; y: number } | null = null;
	let deslizo = false;

	function alPresionar(event: PointerEvent) {
		deslizo = false;
		toque = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY };
	}

	function alSoltar(event: PointerEvent) {
		if (!toque || vistas < 2) return;
		const dx = event.clientX - toque.x;
		const dy = event.clientY - toque.y;
		toque = null;
		if (Math.abs(dx) < UMBRAL_DESLIZAR || Math.abs(dx) < Math.abs(dy)) return;
		deslizo = true;
		manual = true;
		ir(vistaActual + (dx < 0 ? 1 : -1));
	}

	// Un deslizamiento que empezó sobre una foto no abre el producto
	function alClic(event: MouseEvent) {
		if (!deslizo) return;
		event.preventDefault();
		deslizo = false;
	}

	// Solo el foco de teclado pausa: un clic con el ratón no debe dejar el pase detenido
	function alEnfocar(event: FocusEvent) {
		tecladoDentro = (event.target as Element).matches(':focus-visible');
	}

	function alDesenfocar(event: FocusEvent) {
		const destino = event.relatedTarget as Node | null;
		if (!(event.currentTarget as Element).contains(destino)) tecladoDentro = false;
	}
</script>

<svelte:window bind:innerWidth={anchoVentana} bind:innerHeight={altoVentana} />
<svelte:document
	onvisibilitychange={() => (pestanaVisible = document.visibilityState === 'visible')}
/>

<!--
	Portada de la home (la pinta el layout, debajo del header transparente): fotos de producto a
	pantalla completa, de a dos en escritorio y de a una en móvil, con el nombre de la tienda en
	grande por encima. Sin JS muestra la primera vista.
-->
<section
	bind:this={seccion}
	aria-roledescription="carrusel"
	aria-label="Recién llegados"
	class="relative -mt-16 h-svh touch-pan-y overflow-hidden bg-light-one_d md:-mt-24 dark:bg-dark-one_d"
	onpointerenter={(event) => (cursorEncima = event.pointerType === 'mouse')}
	onpointerleave={() => (cursorEncima = false)}
	onpointerdown={alPresionar}
	onpointerup={alSoltar}
	onpointercancel={() => (toque = null)}
	onclickcapture={alClic}
	onfocusin={alEnfocar}
	onfocusout={alDesenfocar}
>
	<div
		class="flex h-full"
		role="group"
		aria-roledescription="diapositiva"
		aria-label="{vistaActual + 1} de {vistas}"
		aria-live={corriendo ? 'off' : 'polite'}
	>
		{@render foto(izquierda, true)}
		{#if total > 1}
			{@render foto(derecha, false)}
		{/if}
	</div>

	<!-- Velo suave arriba: el header (texto del tema) se lee sobre cualquier foto -->
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-light-one/60 to-transparent md:h-36 dark:from-dark-one/60"
	></div>

	<!--
		El nombre de la tienda por encima de las fotos, en su propia fuente (font-titular) y con el
		tracking del nombre del header. En escritorio van dos copias superpuestas, cada una recortada a
		su foto y con el tono de esa foto: sobre una oscura las letras pasan a hueso justo en la unión
	-->
	{@render nombreGrande(tonos.nombreIzquierda, total > 1 ? 'md:[clip-path:inset(0_50%_0_0)]' : '')}
	{#if total > 1}
		{@render nombreGrande(tonos.nombreDerecha, 'hidden md:block [clip-path:inset(0_0_0_50%)]')}
	{/if}

	{#if vistas > 1}
		<button
			type="button"
			data-flecha="anterior"
			class={[
				'absolute bottom-5 left-2 p-2 transition-colors duration-700 focus-visible:outline-1 focus-visible:outline-current motion-reduce:transition-none md:bottom-7 md:left-8 xl:left-10',
				colorTono(tonos.flechaAnterior)
			]}
			aria-label="Ver los anteriores"
			onclick={() => ir(vistaActual - 1)}
		>
			<ArrowNarrowLeftIcon class="h-6 w-10 stroke-1" />
		</button>
		<button
			type="button"
			data-flecha="siguiente"
			class={[
				'absolute right-2 bottom-5 p-2 transition-colors duration-700 focus-visible:outline-1 focus-visible:outline-current motion-reduce:transition-none md:right-8 md:bottom-7 xl:right-10',
				colorTono(tonos.flechaSiguiente)
			]}
			aria-label="Ver los siguientes"
			onclick={() => ir(vistaActual + 1)}
		>
			<ArrowNarrowRightIcon class="h-6 w-10 stroke-1" />
		</button>
	{/if}
</section>

{#snippet foto(producto: TiendaProducto, principal: boolean)}
	<a
		href={href(producto)}
		data-panel={principal ? 'izquierda' : 'derecha'}
		class={[
			'relative block h-full shrink-0 overflow-hidden focus-visible:outline-1 focus-visible:-outline-offset-8 focus-visible:outline-current',
			principal ? (total > 1 ? 'w-full md:w-1/2' : 'w-full') : 'hidden w-1/2 md:block'
		]}
	>
		{#key producto.id}
			<img
				src={imagenUrl(producto.portada_url, 1000)}
				srcset={imagenSrcset(producto.portada_url)}
				sizes={principal ? (total > 1 ? '(min-width: 768px) 50vw, 100vw' : '100vw') : '50vw'}
				alt=""
				loading={principal ? 'eager' : 'lazy'}
				fetchpriority={principal && vistaActual === 0 ? 'high' : 'auto'}
				decoding="async"
				class="absolute inset-0 h-full w-full object-cover"
				in:fade={{ duration: duracion(700) }}
				out:fade={{ duration: duracion(700) }}
			/>
		{/key}
		<span
			data-pie
			class={[
				'absolute bottom-16 left-4 max-w-[calc(100%-2rem)] truncate text-editorial transition-colors duration-700 motion-reduce:transition-none md:bottom-24 md:left-10 xl:left-12',
				colorTono(principal ? tonos.pieIzquierda : tonos.pieDerecha)
			]}
		>
			{producto.nombre}
		</span>
	</a>
{/snippet}

{#snippet nombreGrande(tono: Tono, recorte: string)}
	<p
		aria-hidden="true"
		data-nombre
		class={[
			'pointer-events-none absolute inset-x-0 bottom-[16%] pl-[0.22em] text-center font-titular leading-none font-extralight tracking-[0.22em] whitespace-nowrap uppercase font-stretch-expanded transition-colors duration-700 motion-reduce:transition-none',
			colorTono(tono),
			recorte
		]}
		style:font-size={tamanoNombre}
	>
		<span>{nombre}</span>
	</p>
{/snippet}
