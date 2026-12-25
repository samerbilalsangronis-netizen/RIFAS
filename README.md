# La rifa

Página para vender los números de una rifa: el cliente se registra, aparta su número al instante, paga completo o abona, y sube el comprobante. El organizador lo maneja todo desde `/panel`.

Vite + React + Tailwind, con Supabase (base de datos, cuentas y comprobantes).

## Probar

```bash
npm install
npm run dev     # sin llaves de Supabase arranca en modo demo
npm test        # reglas de la rifa contra un Postgres real
```

Modo demo: `cliente@demo.com` o `admin@demo.com`, clave `demo1234`. Los datos viven solo en ese navegador.

## Publicar

1. **Supabase**: crea un proyecto vacío. En *SQL Editor* ejecuta, en orden, `supabase/migrations/0001_rifas.sql`, `0002_comprobantes.sql`, `0003_copias.sql` y `0004_permiso.sql`.
2. **AWS Amplify**: en la consola crea una app desde GitHub y elige este repo y su rama. `amplify.jsonc` ya trae los comandos, la carpeta y la regla de direcciones. En las variables de entorno de *production* agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (Supabase → *Settings → API*) y vuelve a publicar.
   - Nunca pongas la llave `service_role`, ni ningún secreto con el prefijo `VITE_`: todo lo que lleva ese prefijo queda visible para quien abra la página.
   - Sin esas dos variables la página sale en modo demo, con datos falsos. Compruébalo antes de compartir el enlace.
   - Si la consola te lleva al Amplify Hosting anterior, no lee `amplify.jsonc`: indica `dist` como carpeta de salida y agrega la regla de aplicación de una sola página en *Rewrites and redirects*.
3. En Supabase, *Authentication → URL Configuration*, pon la dirección de Amplify en *Site URL*, y esa misma dirección terminada en `/**` en *Redirect URLs*.
4. El correo de prueba de Supabase envía muy pocos mensajes por hora. Antes de abrir al público configura un SMTP propio, o desactiva *Confirm email*.
5. Regístrate en la página con el correo del organizador y conviértelo en administrador desde *SQL Editor*:
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'correo@del-organizador.com';
   ```
6. Entra a `/panel` → *Ajustes*: crea la rifa y los métodos de pago.

## Reglas

- Un número solo puede tener un dueño: lo garantiza la clave primaria `(rifa, número)`, no la pantalla.
- Un apartado sin pago vence a las horas configuradas y vuelve a la venta. Con pago en revisión o abono, ya no vence.
- Si se rechaza un pago, el cliente recupera el plazo completo.
- Cada pago aprobado genera un recibo numerado. Su QR abre `/recibo/…`, que muestra los datos reales del pago a quien tenga el enlace (sin teléfono, cédula ni referencia).
- Los clientes nunca ven de quién es un número ajeno.
- Al registrar el ganador la rifa queda congelada.

## Copias

*Panel → Reportes → Descargar copia completa* baja un `.zip` con todo, comprobantes incluidos. El plan gratis de Supabase no hace copias y limita la descarga a 5 GB al mes: si hay muchos comprobantes, usa a diario *Solo datos* y la completa cada semana. La copia no trae las claves de los clientes: si hubiera que reconstruir la base en otro proyecto, cada uno tendría que crear su cuenta otra vez y habría que enlazarla con sus números.

## Video de la intro

Va en `public/media/` y se activa en `src/config.ts`. Sin video se muestra una carretera animada.
