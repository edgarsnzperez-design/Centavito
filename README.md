# Centavo

App de finanzas personales en quetzales. Es una PWA: se abre en el navegador y
se instala en la pantalla de inicio del teléfono como una app más.

La interfaz sale del documento de diseño `App de finanzas.html` (Claude Design
Lab) y no se ha retocado: los tokens de color, las tipografías, los radios y la
composición de cada pantalla se extrajeron del bundle y se usan tal cual.

---

## Arrancar

```bash
npm install
npm run dev
```

Se abre en <http://localhost:5173>. Sin configurar nada, la app funciona entera
en **modo local**: los datos se guardan en IndexedDB, en este navegador, y no
hay pantalla de entrar. Para verla llena, entra a **Ajustes → Cargar datos de
ejemplo** y aparecen los ocho movimientos del video.

Para probarla en el teléfono, `npm run dev` también imprime una dirección de
red (`http://192.168.x.x:5173`) accesible desde cualquier aparato de la misma
wifi.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | 86 pruebas: dominio, base de datos, exportación y pantallas |
| `npm run typecheck` | TypeScript en modo estricto |
| `npm run build` | Compila a `dist/` |
| `npm run preview` | Sirve `dist/` en la red local (para probar la PWA) |

---

## Conectar Supabase

Hasta aquí todo vive en un solo dispositivo. Para tener cuentas, entrar desde
el teléfono y la computadora y que se sincronice:

1. Crea un proyecto en [supabase.com](https://supabase.com) (el plan gratuito
   sobra de largo).
2. Abre **SQL Editor → New query** y ejecuta, en orden, cada archivo de
   `supabase/migrations/` (`0001_esquema.sql`, `0002_asistente_inicial.sql`,
   …). Crean las seis tablas, los índices, las políticas de seguridad, el
   alta automática del perfil y el teléfono que pide el asistente inicial.
3. En **Project Settings → API** copia la *Project URL* y la clave *anon*.
4. Copia `.env.example` a `.env.local` y pega ahí los dos valores.
5. Reinicia `npm run dev`.

Ahora aparece la pantalla de entrar. Se usa **código de seis dígitos por
correo**, no enlace mágico: el enlace abre el navegador por defecto del
teléfono, que casi nunca es el contexto de la PWA instalada, y el usuario
acabaría con la sesión iniciada en un sitio y la app en otro.

Un detalle que conviene revisar en Supabase: en **Authentication → Email
Templates → Magic Link**, la plantilla por defecto manda un enlace. Para que
llegue el código hay que dejar `{{ .Token }}` en el cuerpo del correo.

---

## Cómo está montado

```
src/
  estilos/     tokens.css extraído del diseño · app.css con el armazón
  dominio/     cálculos puros y formato — sin React, sin base de datos
  datos/       esquema Dexie, repositorios y semilla
  sync/        subida, bajada y estado de la sincronía
  supabase/    cliente (opcional: si no hay claves, la app va en local)
  componentes/ piezas compartidas
  pantallas/   una por cada pantalla del diseño
```

### Local primero

Todo se escribe primero en IndexedDB y la pantalla se actualiza al instante;
Supabase recibe los cambios después, cuando haya red. Por eso se puede
registrar un gasto en el súper sin datos móviles.

Los identificadores los genera el cliente (`crypto.randomUUID`) para que una
fila creada sin conexión ya nazca con su identidad definitiva. Los borrados son
suaves (`borrado_en`) para que se puedan propagar. En un conflicto gana la
escritura más reciente según `actualizado_en`: para una app personal usada por
una persona en dos o tres aparatos es suficiente, y lo importante —que ningún
cambio se pierda en silencio— está cubierto, porque lo pendiente se reintenta
hasta que el servidor lo confirma.

### Los montos

`monto` se guarda **siempre positivo** y el signo lo determina `tipo`. Guardar
las dos cosas permitiría estados imposibles (un gasto de +500) que habría que
defender en cada cálculo. El signo se aplica al mostrar y al exportar.

### Las fechas

Son cadenas `'YYYY-MM-DD'`, nunca objetos `Date`. `new Date('2026-07-26')` se
interpreta como medianoche UTC, así que en Guatemala se mostraría como el 25:
un movimiento registrado un día aparecería en otro.

---

## Diferencias con el documento de diseño

La interfaz es la del video. Lo que hubo que añadir, porque el diseño no lo
incluía y sin ello la app no funciona:

- **Pantalla de entrar** — no existía. Construida con las mismas piezas.
- **Teclado numérico** al registrar un movimiento. El diseño enseña el monto
  pero no da forma de escribirlo. Se usa un teclado propio en vez del teclado
  del sistema, que taparía las categorías y las cuentas justo cuando hay que
  verlas.
- **Editar y borrar** un movimiento — el propio documento lo listaba como
  pendiente.
- **Formularios** de cuentas, categorías y presupuestos. El diseño solo los
  listaba, aunque ya traía el afordance: la fila punteada «Crear una categoría
  nueva».
- **Estados vacíos** para una cuenta recién creada.
- **Estado de la sincronía** en Ajustes.

Tres ajustes obligados al sacar el diseño del marco de iPhone: la barra de
pestañas pasa de `position:absolute` a `fixed` con `safe-area-inset-bottom`;
los 62px de barra de estado simulada pasan a `safe-area-inset-top`; y en
pantallas anchas la app se centra en una columna de 402px.

### Lo que no está

**El envío automático del Excel por correo cada mes.** La pantalla de Exportar
lo prometía, pero eso necesita un backend con tareas programadas y un servicio
de correo. El interruptor guarda la preferencia y la pantalla lo dice sin
disimular: hoy es un recordatorio dentro de la app, no un correo. La descarga,
en cambio, es real y genera el `.xlsx` con sus tres hojas.

---

## Pruebas

```bash
npm test
```

El caso de referencia son los ocho movimientos del documento de diseño: si los
cálculos están bien, la app reproduce los números del video (Q9,700 de
ingresos, 33% en comida, subtotal de −Q450.50 el 26 de julio). Las pruebas de
pantalla montan cada una con datos reales en jsdom, que es lo que atrapa los
fallos que si no solo aparecerían abriendo el navegador.

## Comprobar a mano

- **Offline**: DevTools → Network → Offline. Registra dos movimientos, mira que
  Ajustes marque los cambios pendientes, vuelve a conectar y comprueba en el
  panel de Supabase que llegaron.
- **Aislamiento entre cuentas**: entra con un segundo correo y comprueba que no
  ve nada de la primera cuenta. Es la prueba de que las políticas RLS funcionan.
- **Instalación**: `npm run build && npm run preview`, abre la dirección de red
  desde el teléfono y usa «Añadir a pantalla de inicio». Debe arrancar sin
  barra de navegador y abrir sin conexión.
