<script lang="ts">
	import { resolve } from '$app/paths';
	import { AuthLayout } from '#lib/components/layout/index.ts';
	import { Heading } from '#lib/components/ui/index.ts';
</script>

<!-- La API no envía correos de recuperación: la contraseña la restablece otra persona del equipo -->
<AuthLayout title="Recuperar contraseña">
	<Heading level="h4" class="text-light-two dark:text-dark-two">Recuperar contraseña</Heading>
	<p class="mt-4 text-sm leading-relaxed text-light-two_d dark:text-dark-two_d">
		La contraseña no se recupera por correo. La restablece desde el panel el propietario de la
		tienda, o un administrador si tu cuenta tiene un rol inferior al suyo:
	</p>

	<ol
		class="mt-6 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-light-two dark:text-dark-two"
	>
		<li>Pídele que entre al panel y abra <strong>Usuarios</strong>.</li>
		<li>
			En el menú de tu cuenta, que elija <strong>Restablecer contraseña</strong> y te comparta la nueva.
		</li>
		<li>Ingresa con ella y cámbiala en <strong>Mi perfil</strong>.</li>
	</ol>

	<p class="mt-6 text-sm leading-relaxed text-light-two_d dark:text-dark-two_d">
		Si la cuenta bloqueada es la del propietario, contacta a quien instaló el sistema.
	</p>

	<a
		href={resolve('/auth/sign-in')}
		class="mt-10 flex h-13 items-center justify-center border border-light-three text-sm font-medium tracking-[0.08em] text-light-three uppercase transition-colors hover:bg-light-three hover:text-light-one dark:border-dark-two dark:text-dark-two dark:hover:bg-dark-two dark:hover:text-dark-one"
	>
		Volver a iniciar sesión
	</a>
</AuthLayout>
