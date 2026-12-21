# Widgets de Centavo desde Windows

La edición se hace en Windows. GitHub Actions utiliza un equipo macOS remoto
con Xcode para compilar y probar iOS. El uso de sus ejecutores puede generar
consumo según el plan de GitHub.

## Formatos

| Ubicación | Formato | Contenido |
| --- | --- | --- |
| Inicio | Pequeño | Saldo del mes |
| Inicio | Mediano | Saldo, gastos y progreso del presupuesto |
| Inicio | Grande | Lo anterior, importe presupuestado y fecha de actualización |
| Bloqueo | En línea | Saldo |
| Bloqueo | Circular | Porcentaje del presupuesto |
| Bloqueo | Rectangular | Saldo y gastos |

Los montos se ocultan inicialmente. Se pueden mostrar desde la app complementaria.
El sistema también puede ocultar contenido sensible en la pantalla bloqueada.

## Probar desde Windows

1. Guarda los cambios del proyecto en un repositorio de GitHub con Actions habilitado.
2. En GitHub abre **Actions → Widgets iOS → Run workflow** y elige `pruebas`.
3. El ejecutor remoto genera el proyecto y ejecuta las pruebas en un simulador.
   Revisa el resultado en la ejecución de Actions.

El flujo de prueba usa una clave de ejemplo y no consulta datos reales.
El simulador no genera una app instalable en tu iPhone.

## Generar una IPA para tu iPhone

Necesitas una membresía de Apple Developer que permita App Groups, un certificado
Apple Distribution con su clave privada en un archivo P12 protegido por contraseña,
y dos perfiles **Ad Hoc** correspondientes a la app y la extensión. Registra el
UDID de tu iPhone en ambos perfiles. Ambos identificadores deben tener habilitado
el mismo App Group. Esto se configura en el portal de Apple Developer.

Con GitHub CLI instalado en Windows y después de `gh auth login`, el script
`Configurar-Firma.ps1` guarda las variables y los secretos en el repositorio
elegido. Ejemplo con rutas que debes sustituir por las tuyas.

```powershell
.\ios-widgets\Configurar-Firma.ps1 `
  -Repositorio "tu-usuario/tu-repo" `
  -Equipo "TU_TEAM_ID" `
  -Bundle "sbs.finanzascentavo.companion" `
  -Grupo "group.sbs.finanzascentavo.widgets" `
  -Certificado "C:\certificados\distribucion.p12" `
  -PerfilApp "C:\certificados\app.mobileprovision" `
  -PerfilWidget "C:\certificados\widget.mobileprovision" `
  -ClaveAnon "TU_CLAVE_PUBLICA_ANON"
```

El script solicita la contraseña de forma oculta y envía los archivos a GitHub
como secretos cifrados. Usa un repositorio privado y limita el acceso a Actions.
No compartas el P12, su contraseña ni claves `service_role` en el chat.

Después ejecuta **Widgets iOS → Run workflow → ad-hoc** y descarga el artefacto
**Centavo-ad-hoc**. La IPA requiere un método de instalación compatible con
Ad Hoc y el dispositivo registrado.

## TestFlight desde Windows

Para instalar mediante TestFlight, crea primero la ficha de la app en App Store
Connect. Usa perfiles **App Store** para ambos identificadores en lugar de Ad Hoc.
Obtén una clave de API de App Store Connect con permiso para subir builds.
En el script de configuración agrega `-ClaveP8`, `-ApiKeyId` y `-IssuerId`.
Guarda los archivos privados fuera del repositorio.

Ejecuta **Widgets iOS → Run workflow → testflight**. El flujo firma y envía el
build a Apple. Después de su procesamiento, habilita el build para tus testers
en App Store Connect e instálalo con TestFlight en el iPhone. La selección
`testflight` autoriza el envío a Apple.

Para obtener el certificado desde Windows puedes generar un CSR con OpenSSL,
solicitar Apple Distribution en Apple Developer y convertir el certificado
descargado y su clave privada a P12. Registra los identificadores y el App Group
en el portal de Apple Developer antes de crear los perfiles. Conserva la clave
privada y la contraseña en un lugar seguro.

## Uso y actualización

Entra con el correo de tu cuenta de Centavo y el código de Supabase. La plantilla
de correo debe incluir `{{ .Token }}`, igual que para la PWA. La app consulta
los datos sincronizados en Supabase con la sesión del usuario y guarda un
resumen en el grupo compartido. La sesión se almacena en el llavero de la app.
Los widgets se actualizan al abrir o actualizar la app complementaria. Los
cambios hechos en la PWA deben haberse sincronizado primero. La extensión todavía
no descarga datos en segundo plano.

Mantén pulsada la pantalla de inicio, elige Editar → Añadir widget y busca
Centavo. Para la pantalla bloqueada, personaliza sus widgets.
