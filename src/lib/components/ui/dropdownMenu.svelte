<script lang="ts">
	import type { DropdownOption } from '#lib/interfaces/index.ts';
	import { clickOutside, portal } from '#lib/utils/index.ts';
	import { scale } from 'svelte/transition';

	interface Props {
		options: DropdownOption[];
		width: number;
		class?: string;
		isOpen: boolean;
		triggerElement?: HTMLElement;
	}

	let {
		options,
		width,
		class: className = '',
		isOpen = $bindable(),
		triggerElement
	}: Props = $props();

	/** Separación entre el botón y el menú, y margen mínimo con el borde de la pantalla */
	const GAP = 4;
	const MARGEN = 8;

	interface Posicion {
		top?: number;
		bottom?: number;
		right: number;
		maxHeight: number;
		arriba: boolean;
	}

	let dropdownElement = $state<HTMLElement>();
	let posicion = $state<Posicion>();

	function handleSelect(option: DropdownOption) {
		if (option.disabled) return;
		if (option.action) {
			option.action();
		}
		close();
	}

	function close(): void {
		isOpen = false;
	}

	// Se abre hacia abajo; si no entra y arriba hay más espacio, hacia arriba. Si tampoco entra
	// ahí, se limita la altura al espacio disponible y el menú hace scroll
	function calcularPosicion(trigger: HTMLElement, menu: HTMLElement): Posicion {
		// position: fixed se mide desde el viewport, no hay que sumar el scroll
		const rect = trigger.getBoundingClientRect();
		const alto = menu.scrollHeight;
		const espacioAbajo = window.innerHeight - rect.bottom - GAP - MARGEN;
		const espacioArriba = rect.top - GAP - MARGEN;
		const arriba = alto > espacioAbajo && espacioArriba > espacioAbajo;
		const right = Math.max(MARGEN, window.innerWidth - rect.right);

		return arriba
			? {
					bottom: window.innerHeight - rect.top + GAP,
					right,
					maxHeight: espacioArriba,
					arriba
				}
			: { top: rect.bottom + GAP, right, maxHeight: espacioAbajo, arriba };
	}

	$effect(() => {
		if (isOpen && triggerElement && dropdownElement) {
			posicion = calcularPosicion(triggerElement, dropdownElement);
		} else if (!isOpen) {
			posicion = undefined;
		}
	});

	// El menú queda fijo en la pantalla: si la lista se desplaza o cambia el tamaño, se despegaría
	// del botón, así que se cierra (salvo el scroll dentro del propio menú)
	function handleScroll(event: Event) {
		if (isOpen && !dropdownElement?.contains(event.target as Node)) close();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (isOpen && event.key === 'Escape') {
			close();
			triggerElement?.focus();
		}
	}
</script>

<svelte:window onresize={() => isOpen && close()} onkeydown={handleKeydown} />
<svelte:document onscrollcapture={handleScroll} />

{#if isOpen}
	<div
		use:portal
		use:clickOutside={{ callback: () => close(), exclude: triggerElement }}
		bind:this={dropdownElement}
		class="fixed z-[9999] overflow-y-auto border border-light-four bg-light-one focus:outline-none dark:border-dark-one dark:bg-dark-one_d {className}"
		class:invisible={!posicion}
		style:width="{width}px"
		style:top={posicion?.top !== undefined ? `${posicion.top}px` : undefined}
		style:bottom={posicion?.bottom !== undefined ? `${posicion.bottom}px` : undefined}
		style:right={posicion ? `${posicion.right}px` : undefined}
		style:max-height={posicion ? `${posicion.maxHeight}px` : undefined}
		style:transform-origin={posicion?.arriba ? 'bottom right' : 'top right'}
		role="menu"
		aria-orientation="vertical"
		tabindex="-1"
		transition:scale={{ duration: 120, start: 0.95, opacity: 0 }}
	>
		{#each options as option, i (option.id || i)}
			{#if option.divider && i > 0}
				<div class="border-t border-light-four dark:border-dark-four"></div>
			{/if}
			<div class="py-1" role="none">
				<button
					class={`group flex w-full items-center px-4 py-2 text-sm ${option.disabled ? 'cursor-not-allowed text-light-two dark:text-dark-two' : 'text-light-two hover:bg-light-one_d hover:text-light-two_d dark:text-dark-two dark:hover:bg-dark-one_d dark:hover:text-dark-two'}`}
					role="menuitem"
					tabindex="-1"
					onclick={() => handleSelect(option)}
					disabled={option.disabled}
				>
					{#if option.icon}
						<span
							class="mr-3 size-5 text-light-two group-hover:text-light-two_d dark:text-dark-two dark:group-hover:text-dark-two_d"
						>
							<option.icon />
						</span>
					{/if}
					{option.label}
				</button>
			</div>
		{/each}
	</div>
{/if}
