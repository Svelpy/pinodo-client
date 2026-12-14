<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { APP_SITE_CONFIG } from '#lib/constants/index.ts';

	// Último recurso: SvelteKit muestra esta página cuando falla el load de un layout que no tiene
	// un +error.svelte por encima (p. ej. `(tienda)/+layout.ts` si la API no responde: el
	// +error.svelte de la tienda no puede atrapar el error de su propio layout). Por eso no depende
	// de los datos de la tienda y usa la marca de la plataforma.
	const noEncontrado = $derived(page.status === 404);
	const titulo = $derived(noEncontrado ? 'Página no encontrada' : 'Algo salió mal');
</script>

<svelte:head>
	<title>{titulo} | {APP_SITE_CONFIG.APP_NAME}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main
	class="flex min-h-dvh flex-col items-center justify-center bg-light-one px-6 text-center text-light-two dark:bg-dark-one dark:text-dark-two"
>
	<p class="text-sm text-light-two_d tabular-nums dark:text-dark-two_d">{page.status}</p>
	<h1 class="mt-3 text-lg font-semibold">{titulo}</h1>
	<p class="mt-4 max-w-md text-sm text-light-two_d dark:text-dark-two_d">
		{noEncontrado
			? 'La página que buscas no existe o el enlace cambió.'
			: (page.error?.message ?? 'Inténtalo de nuevo en unos minutos.')}
	</p>

	<div class="mt-10 flex flex-wrap items-center justify-center gap-4 text-sm">
		{#if !noEncontrado}
			<!-- Lo habitual es que la API no respondiera: volver a cargar la misma página -->
			<button
				type="button"
				onclick={() => location.reload()}
				class="inline-flex h-11 items-center bg-light-two px-8 text-light-one hover:bg-light-two_d dark:bg-dark-two dark:text-dark-one dark:hover:bg-dark-two_d"
			>
				Reintentar
			</button>
		{/if}
		<a
			href={resolve('/(tienda)')}
			class="inline-flex h-11 items-center border border-current px-8 hover:bg-light-one_d dark:hover:bg-dark-one_d"
		>
			Ir al inicio
		</a>
	</div>
</main>
