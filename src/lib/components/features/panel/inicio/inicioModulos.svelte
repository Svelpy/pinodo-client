<script lang="ts">
	import type { NavSection } from '#lib/interfaces/index.ts';

	interface Props {
		/** Navegación ya filtrada por rol (filterNavigation) */
		sections: NavSection[];
	}

	let { sections }: Props = $props();

	/** Texto de ayuda de cada módulo; los ids son los de PANEL_NAVIGATION */
	const DESCRIPCIONES: Record<string, string> = {
		kardex: 'Movimientos, ajustes y valor del stock.',
		finanzas: 'Ventas y rentabilidad por periodo.',
		venta: 'Cobra en caja y consulta el historial de ventas.',
		productos: 'Catálogo con colores, tallas, precios y stock.',
		secciones: 'Agrupa el catálogo en secciones de la tienda.',
		archivos: 'Imágenes y archivos subidos.',
		usuarios: 'Cuentas del equipo y sus roles.',
		'mi-negocio': 'Datos, logo y contacto de la tienda.',
		perfil: 'Tus datos y tu contraseña.'
	};

	// El inicio no se enlaza a sí mismo
	const visibles = $derived(
		sections
			.map((section) => ({
				...section,
				items: section.items.filter((item) => item.id !== 'inicio')
			}))
			.filter((section) => section.items.length > 0)
	);
</script>

{#each visibles as section (section.id)}
	<section aria-labelledby="inicio-{section.id}">
		<h2
			id="inicio-{section.id}"
			class="border-b border-light-two pb-2 text-sm font-semibold text-light-two dark:border-dark-two dark:text-dark-two"
		>
			{section.label}
		</h2>
		<ul class="grid md:grid-cols-2 md:gap-x-8 xl:grid-cols-3">
			{#each section.items as item (item.id)}
				{@const Icon = item.icon}
				<li class="border-b border-light-one_d py-4 dark:border-dark-one_d">
					<a href={item.href} class="group flex items-start gap-3">
						<Icon class="mt-0.5 size-5 shrink-0 text-light-two dark:text-dark-two" />
						<span class="min-w-0">
							<span
								class="block font-semibold text-light-two underline-offset-4 group-hover:underline dark:text-dark-two"
							>
								{item.label}
							</span>
							{#if DESCRIPCIONES[item.id]}
								<span class="mt-0.5 block text-xs text-light-two_d dark:text-dark-two_d">
									{DESCRIPCIONES[item.id]}
								</span>
							{/if}
						</span>
					</a>
					{#if item.children?.length}
						<div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 pl-8">
							{#each item.children as child (child.id)}
								<a
									href={child.href}
									class="py-1 text-xs text-light-two_d underline underline-offset-4 transition-colors hover:text-light-two dark:text-dark-two_d dark:hover:text-dark-two"
								>
									{child.label}
								</a>
							{/each}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
{/each}
