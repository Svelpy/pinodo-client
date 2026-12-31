<script module lang="ts">
	/** Slug público de cada producto ya consultado: compartir dos veces no repite la consulta */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- caché, no se lee en el template
	const slugs = new Map<string, string>();
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { AlertBox, Button, Sheet } from '#lib/components/ui/index.ts';
	import { APP_SITE_CONFIG, PINODO_SITE_URL } from '#lib/constants/index.ts';
	import {
		BrandXIcon,
		CheckIcon,
		CopyIcon,
		FacebookIcon,
		ShareIcon,
		TelegramIcon,
		WhatsappIcon
	} from '#lib/icons/outline/index.ts';
	import type { Producto } from '#lib/interfaces/index.ts';
	import { AppError, errorService, tiendaPublicaService } from '#lib/services/index.ts';
	import { currentTiendaStore } from '#lib/stores/index.ts';
	import {
		compartirEnlaces,
		compartirTextoProducto,
		productoUrlCompartir
	} from '#lib/utils/index.ts';

	/**
	 * Compartir un producto desde el panel con el mismo enlace público de su ficha en la tienda
	 * (`https://pinodo.net/{slug}-p{id}`), nunca con una URL del panel. El listado del panel no trae el
	 * slug: se pide a la ficha pública, que además confirma que el producto se ve en la tienda.
	 */
	interface Props {
		/** Producto a compartir; null = cerrado */
		producto: Producto | null;
		onClose: () => void;
	}

	let { producto, onClose }: Props = $props();

	let url = $state('');
	let error = $state('');
	let isLoading = $state(false);
	let copiado = $state(false);
	let temporizador: ReturnType<typeof setTimeout> | undefined;
	// Evita que la respuesta de un producto anterior pise a la del actual
	let lastRequestId = 0;

	const puedeHojaNativa = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

	const texto = $derived(
		producto
			? compartirTextoProducto({
					nombre: producto.nombre,
					tienda: $currentTiendaStore?.nombre_tienda ?? APP_SITE_CONFIG.APP_NAME,
					precioDesde: producto.resumen.precio_desde,
					precioHasta: producto.resumen.precio_hasta
				})
			: ''
	);

	const redes = $derived.by(() => {
		if (!url) return [];
		const enlaces = compartirEnlaces(url, texto);
		return [
			{ nombre: 'WhatsApp', href: enlaces.whatsapp, icon: WhatsappIcon },
			{ nombre: 'Facebook', href: enlaces.facebook, icon: FacebookIcon },
			{ nombre: 'X', href: enlaces.x, icon: BrandXIcon },
			{ nombre: 'Telegram', href: enlaces.telegram, icon: TelegramIcon }
		];
	});

	$effect(() => {
		const actual = producto;
		untrack(() => preparar(actual));
	});

	$effect(() => () => clearTimeout(temporizador));

	async function preparar(actual: Producto | null) {
		const requestId = ++lastRequestId;
		url = '';
		error = '';
		copiado = false;
		if (!actual) return;

		let slug = slugs.get(actual.id);
		if (!slug) {
			isLoading = true;
			try {
				slug = (await tiendaPublicaService.producto(actual.id)).slug;
				slugs.set(actual.id, slug);
			} catch (err) {
				if (requestId !== lastRequestId) return;
				error =
					err instanceof AppError && err.status === 404
						? 'Este producto todavía no se ve en la tienda (puede no tener colores o tallas cargados), así que su enlace no abriría.'
						: errorService.getMessage(err);
				return;
			} finally {
				if (requestId === lastRequestId) isLoading = false;
			}
		}
		if (requestId !== lastRequestId) return;

		url = productoUrlCompartir(PINODO_SITE_URL, { slug, id: actual.id });
		// En el celular se abre directo la hoja de compartir del sistema
		if (puedeHojaNativa) await compartirNativo();
	}

	async function compartirNativo() {
		if (!producto || !url) return;
		const datos: ShareData = { title: producto.nombre, text: texto, url };
		if (navigator.canShare && !navigator.canShare(datos)) return;
		try {
			await navigator.share(datos);
			onClose();
		} catch (err) {
			// Cerró la hoja: listo. Otro error (p. ej. el navegador la bloqueó tras la espera):
			// quedan las opciones de abajo y el botón para volver a intentarlo
			if (err instanceof DOMException && err.name === 'AbortError') onClose();
		}
	}

	async function copiar() {
		try {
			await navigator.clipboard.writeText(url);
		} catch {
			// Sin permiso de portapapeles: se muestra para copiarlo a mano
			window.prompt('Copia el enlace:', url);
			return;
		}
		copiado = true;
		clearTimeout(temporizador);
		temporizador = setTimeout(() => (copiado = false), 1800);
	}
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- enlaces externos de cada red -->
<Sheet
	open={!!producto}
	{onClose}
	title="Compartir producto"
	description={producto
		? `${producto.nombre}. Se comparte el enlace de su ficha en la tienda.`
		: ''}
>
	{#if isLoading}
		<p
			role="status"
			class="animate-pulse py-6 text-center text-sm text-light-two_d dark:text-dark-two_d"
		>
			Preparando el enlace…
		</p>
	{:else if error}
		<AlertBox>{error}</AlertBox>
	{:else if url}
		<div class="space-y-4">
			<p
				class="border border-light-four px-3 py-2 text-sm break-all text-light-two dark:border-dark-four dark:text-dark-two"
			>
				{url}
			</p>

			{#if puedeHojaNativa}
				<Button type="button" class="w-full" onclick={compartirNativo}>
					{#snippet leftIcon()}<ShareIcon class="size-5" />{/snippet}
					Compartir
				</Button>
			{/if}

			<ul class="grid grid-cols-2 gap-2">
				{#each redes as red (red.nombre)}
					<li>
						<a
							href={red.href}
							target="_blank"
							rel="noopener noreferrer"
							class="flex items-center gap-3 border border-light-four px-3 py-2.5 text-sm text-light-two hover:bg-light-one_d focus-visible:ring-2 focus-visible:ring-light-three focus-visible:outline-none dark:border-dark-four dark:text-dark-two dark:hover:bg-dark-one_d"
						>
							<red.icon class="size-5 shrink-0" />
							{red.nombre}
						</a>
					</li>
				{/each}
			</ul>

			<Button type="button" variant="secondary" class="w-full" onclick={copiar}>
				{#snippet leftIcon()}
					{#if copiado}<CheckIcon class="size-5" />{:else}<CopyIcon class="size-5" />{/if}
				{/snippet}
				<span aria-live="polite">{copiado ? 'Enlace copiado' : 'Copiar enlace'}</span>
			</Button>
		</div>
	{/if}
</Sheet>
