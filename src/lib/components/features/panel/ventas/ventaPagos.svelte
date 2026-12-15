<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { SegmentedPicker } from '#lib/components/ui/index.ts';
	import { METODO_PAGO, type MetodoPago } from '#lib/constants/index.ts';
	import { PlusIcon, TrashIcon } from '#lib/icons/outline/index.ts';
	import type { PagoLinea } from '#lib/interfaces/index.ts';
	import {
		formatCurrency,
		liquidarPagos,
		montoTexto,
		nuevoPago,
		parseMonto,
		toCents
	} from '#lib/utils/index.ts';
	import { VENTA_LIMITS } from '#lib/zod/index.ts';
	import { METODO_OPCIONES } from './ventaOpciones.ts';

	/**
	 * Cómo paga el cliente: una tarjeta por pago con su método, monto y referencia. Arranca con un
	 * pago en efectivo por el total. "Dividir pago" agrega otro sin tocar los que hay. El monto del
	 * efectivo es lo que entrega el cliente: lo que pase del total se muestra como cambio (y se
	 * descuenta al enviar, ver `liquidarPagos`). El primer pago que el cajero aún no escribió
	 * (`auto`) se lleva lo que falte para el total. Los errores llegan con la ruta completa
	 * (`pagos.0.monto`, `pagos`).
	 */
	interface Props {
		pagos: PagoLinea[];
		/** Total a cobrar */
		total: number;
		errores?: Record<string, string>;
		disabled?: boolean;
		label?: string;
	}

	let {
		pagos = $bindable(),
		total,
		errores = {},
		disabled = false,
		label = 'Pago'
	}: Props = $props();

	const id = $props.id();

	const varios = $derived(pagos.length > 1);
	const liquidacion = $derived(liquidarPagos(pagos, total));

	// En la tarjeta no caben los iconos: solo el nombre
	const sinIcono = ({ value, label, shortLabel }: (typeof METODO_OPCIONES.mas)[number]) => ({
		value,
		label,
		shortLabel
	});
	const FRECUENTES = METODO_OPCIONES.frecuentes.map(sinIcono);
	const MAS = METODO_OPCIONES.mas.map(sinIcono);

	/** El primer pago automático se lleva lo que los demás no cubren */
	function autocompletar() {
		const objetivo = pagos.find((pago) => pago.auto);
		if (!objetivo) return;
		const resto = pagos
			.filter((pago) => pago !== objetivo)
			.reduce((sum, pago) => sum + toCents(parseMonto(pago.monto) ?? 0), 0);
		const monto = montoTexto(toCents(total) - resto);
		if (objetivo.monto !== monto) objetivo.monto = monto;
	}

	// Cambia el total (carrito, descuento) o la lista de pagos: el automático los sigue
	$effect(() => {
		void total;
		void pagos.length;
		untrack(autocompletar);
	});

	function setMetodo(index: number, metodo: MetodoPago) {
		pagos[index].metodo = metodo;
	}

	function setMonto(index: number, monto: string) {
		pagos[index].monto = monto;
		pagos[index].auto = false;
		autocompletar();
	}

	async function focusMonto(index: number) {
		await tick();
		document.getElementById(`${id}-monto-${index}`)?.focus();
	}

	function dividir() {
		// El nuevo pago usa un método frecuente que aún no está; los montos que hay no cambian
		const libre = FRECUENTES.find((opcion) => !pagos.some((pago) => pago.metodo === opcion.value));
		pagos = [...pagos, { ...nuevoPago(libre?.value ?? null), auto: true }];
		autocompletar();
		focusMonto(pagos.length - 1);
	}

	function quitar(index: number) {
		pagos = pagos.filter((_, i) => i !== index);
		autocompletar();
	}

	const campoClass =
		'h-10 w-full min-w-0 border bg-light-one text-sm text-light-two outline-none transition-colors hover:border-light-two focus:border-light-three disabled:cursor-not-allowed disabled:opacity-50 dark:bg-dark-one dark:text-dark-two dark:hover:border-dark-two dark:focus:border-dark-three';
	const bordeClass = (error?: string) =>
		error
			? 'border-light-error dark:border-dark-error'
			: 'border-light-four dark:border-dark-one_d';
</script>

<div class="space-y-2">
	<div class="flex items-center justify-between gap-3">
		<p id="{id}-label" class="text-sm font-medium text-light-two dark:text-dark-two">{label}</p>
		{#if pagos.length < VENTA_LIMITS.PAGOS_MAX}
			<button
				type="button"
				onclick={dividir}
				{disabled}
				class="-my-2 inline-flex h-9 items-center gap-1 text-sm font-medium text-light-accent hover:underline disabled:pointer-events-none disabled:opacity-50 dark:text-dark-accent"
			>
				<PlusIcon class="size-4" />
				Dividir pago
			</button>
		{/if}
	</div>

	<ul class="space-y-2" aria-labelledby="{id}-label">
		{#each pagos as pago, index (pago.id)}
			{@const n = index + 1}
			{@const nombre = varios ? `del pago ${n}` : 'del pago'}
			{@const errorMetodo = errores[`pagos.${index}.metodo`]}
			{@const errorMonto = errores[`pagos.${index}.monto`]}
			{@const errorReferencia = errores[`pagos.${index}.referencia`]}
			<li class="space-y-2 border border-light-one_d p-2.5 dark:border-dark-one_d">
				<SegmentedPicker
					label="Método {nombre}"
					showLabel={false}
					options={FRECUENTES}
					more={MAS}
					moreLabel="Más"
					value={pago.metodo}
					onChange={(metodo: MetodoPago) => setMetodo(index, metodo)}
					columns={4}
					size="sm"
					{disabled}
					error={errorMetodo}
				/>

				<div
					class={[
						'grid gap-2',
						varios ? 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]' : 'grid-cols-2'
					]}
				>
					<label
						class={[
							campoClass,
							bordeClass(errorMonto),
							'flex cursor-text items-center gap-2 px-2.5 focus-within:border-light-three dark:focus-within:border-dark-three'
						]}
					>
						<span class="text-xs text-light-two_d dark:text-dark-two_d" aria-hidden="true">Bs</span>
						<input
							id="{id}-monto-{index}"
							aria-label="Monto {nombre}"
							aria-invalid={!!errorMonto}
							inputmode="decimal"
							placeholder="0,00"
							autocomplete="off"
							value={pago.monto}
							oninput={(event) => setMonto(index, event.currentTarget.value)}
							onfocus={(event) => event.currentTarget.select()}
							{disabled}
							class="w-full min-w-0 border-0 bg-transparent p-0 text-sm font-medium tabular-nums outline-none focus:ring-0"
						/>
					</label>

					<input
						aria-label="Referencia {nombre} (opcional)"
						placeholder={pago.metodo === METODO_PAGO.EFECTIVO || !pago.metodo
							? 'Referencia'
							: 'N.º operación'}
						autocomplete="off"
						maxlength={VENTA_LIMITS.PAGO_REFERENCIA_MAX}
						bind:value={pago.referencia}
						{disabled}
						class={[campoClass, bordeClass(errorReferencia), 'px-2.5']}
					/>

					{#if varios}
						<button
							type="button"
							onclick={() => quitar(index)}
							{disabled}
							aria-label="Quitar el pago {n}"
							class="inline-flex size-10 items-center justify-center text-light-two_d hover:bg-light-one_d hover:text-light-error disabled:opacity-50 dark:text-dark-two_d dark:hover:bg-dark-one_d dark:hover:text-dark-error"
						>
							<TrashIcon class="size-4" />
						</button>
					{/if}
				</div>

				{#each [errorMonto, errorReferencia].filter(Boolean) as error (error)}
					<p role="alert" class="text-sm text-light-error dark:text-dark-error">{error}</p>
				{/each}
			</li>
		{/each}
	</ul>

	<!-- Lo que el cajero necesita saber antes de cobrar: si falta, si sobra o cuánto devolver -->
	<div aria-live="polite">
		{#if liquidacion.falta > 0}
			<p class="flex items-baseline justify-between gap-3 text-sm">
				<span class="text-light-two_d dark:text-dark-two_d">Falta</span>
				<span class="font-semibold text-light-two tabular-nums dark:text-dark-two">
					{formatCurrency(liquidacion.falta)}
				</span>
			</p>
		{:else if liquidacion.sobra > 0}
			<p
				class="flex items-baseline justify-between gap-3 text-sm text-light-error dark:text-dark-error"
			>
				<span>Sobra (solo el efectivo da cambio)</span>
				<span class="font-semibold tabular-nums">{formatCurrency(liquidacion.sobra)}</span>
			</p>
		{:else if liquidacion.conEfectivo}
			<p class="flex items-baseline justify-between gap-3">
				<span class="text-sm font-medium text-light-success dark:text-dark-success">Cambio</span>
				<span class="text-lg font-bold text-light-success tabular-nums dark:text-dark-success">
					{formatCurrency(liquidacion.cambio)}
				</span>
			</p>
		{/if}
	</div>

	{#if errores.pagos}
		<p role="alert" class="text-sm text-light-error dark:text-dark-error">{errores.pagos}</p>
	{/if}
</div>
