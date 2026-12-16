import { DIAS_SEMANA } from '#lib/constants/index.ts';
import type {
	Tienda,
	TiendaFormValues,
	TiendaImagenForm,
	UpdateTiendaRequest
} from '#lib/interfaces/index.ts';
import type { TiendaFormData } from '#lib/zod/index.ts';

/** Código de país que se propone si el negocio aún no guardó ningún número con código */
export const CODIGO_PAIS_DEFAULT = '+591';

// Los códigos de país (E.164) no son prefijo unos de otros: con los de 1 y 2 dígitos se sabe dónde
// termina el código; cualquier otro tiene 3 dígitos.
const CODIGOS_1 = ['1', '7'];
const CODIGOS_2 =
	'20 27 30 31 32 33 34 36 39 40 41 43 44 45 46 47 48 49 51 52 53 54 55 56 57 58 60 61 62 63 64 65 66 81 82 84 86 90 91 92 93 94 95 98'.split(
		' '
	);

/** Código de país de un número guardado (`+59171234567` → `+591`); '' si no empieza con + */
function codigoDe(numero: string | null): string {
	if (!numero?.startsWith('+')) return '';
	const digitos = numero.slice(1);
	if (CODIGOS_1.includes(digitos.slice(0, 1))) return `+${digitos.slice(0, 1)}`;
	if (CODIGOS_2.includes(digitos.slice(0, 2))) return `+${digitos.slice(0, 2)}`;
	return `+${digitos.slice(0, 3)}`;
}

/** Quita el código del número guardado si lo lleva */
function sinCodigo(numero: string | null, codigo: string): string {
	if (!numero) return '';
	return codigo && numero.startsWith(codigo) ? numero.slice(codigo.length) : numero;
}

/** Antepone el código de país al número (si hay número y no trae ya su propio "+") */
export function conCodigoPais(codigo: string, numero: string): string {
	const num = numero.trim();
	const cod = codigo.trim().replace(/^\+/, '');
	if (!num || !cod || num.startsWith('+')) return num;
	return `+${cod}${num}`;
}

/** Valores del formulario con el código de país ya unido al WhatsApp y al teléfono */
export function unirCodigoPais(values: TiendaFormValues): TiendaFormValues {
	return {
		...values,
		whatsapp: conCodigoPais(values.codigo_pais, values.whatsapp),
		telefono: conCodigoPais(values.codigo_pais, values.telefono)
	};
}

/** Horas que se proponen al abrir un día que estaba cerrado */
export const HORARIO_DEFAULT = { apertura: '09:00', cierre: '18:00' } as const;

/** Valores iniciales del formulario "Mi negocio" a partir de la configuración guardada */
export function toTiendaForm(tienda: Tienda): TiendaFormValues {
	const horario = tienda.horario ?? {};
	const codigo = codigoDe(tienda.whatsapp) || codigoDe(tienda.telefono) || CODIGO_PAIS_DEFAULT;
	return {
		nombre_tienda: tienda.nombre_tienda,
		descripcion: tienda.descripcion ?? '',
		email_contacto: tienda.email_contacto ?? '',
		codigo_pais: codigo,
		telefono: sinCodigo(tienda.telefono, codigo),
		whatsapp: sinCodigo(tienda.whatsapp, codigo),
		direccion: tienda.direccion ?? '',
		map_url: tienda.map_url ?? '',
		ciudad: tienda.ciudad ?? '',
		// Los 7 días siempre, en orden: un día ausente en la API está cerrado
		horario: DIAS_SEMANA.map((dia) => {
			const [apertura, cierre] = horario[dia]?.split('-') ?? [];
			return {
				dia,
				abierto: dia in horario,
				apertura: apertura ?? HORARIO_DEFAULT.apertura,
				cierre: cierre ?? HORARIO_DEFAULT.cierre
			};
		}),
		redes_sociales: Object.entries(tienda.redes_sociales ?? {}).map(([red, url]) => ({ red, url }))
	};
}

/**
 * Huella del formulario para saber si hay cambios sin guardar. Ignora lo que no cambia lo que se
 * enviaría: las horas de un día cerrado, los espacios en los extremos y las filas de redes vacías.
 */
export function tiendaFormSignature(values: TiendaFormValues): string {
	// Los números tal como se enviarían: cambiar solo el código sin números no es un cambio
	const { horario, redes_sociales, ...textos } = unirCodigoPais(values);
	return JSON.stringify({
		...Object.fromEntries(
			Object.entries(textos)
				.filter(([key]) => key !== 'codigo_pais')
				.map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
		),
		horario: horario.map((dia) => (dia.abierto ? `${dia.apertura}-${dia.cierre}` : null)),
		redes_sociales: redes_sociales
			.map(({ red, url }) => [red.trim().toLowerCase(), url.trim()])
			.filter(([red, url]) => red || url)
	});
}

/** Mismo contenido sin importar el orden de las claves */
function sameRecord(a: Record<string, string> | null, b: Record<string, string> | null): boolean {
	const entriesA = Object.entries(a ?? {});
	const recordB = b ?? {};
	return (
		entriesA.length === Object.keys(recordB).length &&
		entriesA.every(([key, value]) => recordB[key] === value)
	);
}

const TEXTOS = [
	'descripcion',
	'email_contacto',
	'telefono',
	'whatsapp',
	'direccion',
	'map_url',
	'ciudad'
] as const;

/** Body del PATCH: solo lo que difiere de la configuración guardada */
export function buildTiendaPatch(
	tienda: Tienda,
	data: TiendaFormData,
	imagenes: { logo: TiendaImagenForm; favicon: TiendaImagenForm }
): UpdateTiendaRequest {
	const patch: UpdateTiendaRequest = {};

	if (data.nombre_tienda !== tienda.nombre_tienda) patch.nombre_tienda = data.nombre_tienda;
	for (const key of TEXTOS) {
		if (data[key] !== (tienda[key] ?? null)) patch[key] = data[key];
	}
	if (!sameRecord(data.horario, tienda.horario)) patch.horario = data.horario;
	if (!sameRecord(data.redes_sociales, tienda.redes_sociales)) {
		patch.redes_sociales = data.redes_sociales;
	}

	// Un archivo nuevo ya reemplaza al anterior; quitar solo tiene sentido si hay uno guardado
	if (imagenes.logo.file) patch.logo = imagenes.logo.file;
	else if (imagenes.logo.eliminar && tienda.logo_url) patch.eliminar_logo = true;
	if (imagenes.favicon.file) patch.favicon = imagenes.favicon.file;
	else if (imagenes.favicon.eliminar && tienda.favicon_url) patch.eliminar_favicon = true;

	return patch;
}

/**
 * Campo al que corresponde un `INVALID_IMAGE` de `PATCH /config/`. La API no dice cuál de las dos
 * imágenes rechazó (`details` viene vacío): si se envió solo una, es esa; si se enviaron las dos,
 * `null` y el mensaje se muestra arriba del formulario.
 */
export function campoImagenRechazada(patch: UpdateTiendaRequest): 'logo' | 'favicon' | null {
	if (patch.logo && !patch.favicon) return 'logo';
	if (patch.favicon && !patch.logo) return 'favicon';
	return null;
}
