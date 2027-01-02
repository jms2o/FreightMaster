# Publicar Freight Master en Hostinger

Esta rama usa Next.js en Node.js 24 y MySQL. Usa una portada fija y ligera y conserva el icono del chat, las cotizaciones, los itinerarios y el acceso ID/PIN. La IA no está conectada.

## 1. Crear la aplicación

En hPanel: Sitios web → Añadir sitio web → Aplicación web Node.js → conectar GitHub → `jms2o/FreightMaster` → rama `main`. Selecciona Next.js, Node.js 24 y el dominio provisional gratuito de tu alojamiento. No es necesario comprar un dominio para esta prueba.

Ajustes del proyecto:

- Instalación: `pnpm install --frozen-lockfile` (se incluye `pnpm-lock.yaml`).
- Compilación: `pnpm run build`.
- Arranque: `pnpm start`.
- Raíz del proyecto: `/`.
- El puerto lo asigna Hostinger mediante `PORT`.

Si hPanel solicita un directorio de salida de Next.js, conserva la detección del framework (`.next`); no selecciones un despliegue solo de archivos estáticos.

## 2. Crear una base MySQL nueva

En el panel de ese sitio: Bases de datos → Administración. Crea una base y un usuario exclusivos de esta prueba. Usa los nombres completos con el prefijo que muestra Hostinger. Conserva la contraseña en tu gestor o en el panel; no la pegues en GitHub.

El servidor crea las tablas faltantes la primera vez que se consulta la base. Usa únicamente `CREATE TABLE IF NOT EXISTS`; no borra tablas ni importa datos de otros proyectos. No reutilices la base de TramitexFederal ni la de otro sitio.

## 3. Variables del servidor

Añádelas en la sección de variables de entorno de la aplicación y reinicia o despliega de nuevo. `.env.example` es una plantilla sin secretos.

| Nombre | Valor |
| --- | --- |
| `APP_URL` | URL HTTPS completa del dominio provisional, por ejemplo `https://TU-DOMINIO-PROVISIONAL`; sin barra final |
| `DB_HOST` | `127.0.0.1` para MySQL del mismo alojamiento Hostinger |
| `DB_PORT` | `3306` |
| `DB_NAME` | Nombre completo de la base nueva |
| `DB_USER` | Usuario completo de la base nueva |
| `DB_PASSWORD` | Contraseña que elegiste para esa base |
| `ADMIN_USERNAME` | Tu usuario administrativo; por defecto `admin` |
| `ADMIN_PASSWORD` | Tu contraseña única de 16 a 128 caracteres |

No uses el prefijo `NEXT_PUBLIC_` para estas variables. No hay credenciales de OpenAI ni se necesita una suscripción de API para esta versión.

El usuario y la contraseña del administrador principal se configuran en el servidor. Las cuentas adicionales se crean desde la sección Usuarios administradores de `/control`; no hay registro público. Cada nueva cuenta tiene nombre, usuario único de 3 a 50 caracteres y contraseña de 16 a 128 caracteres. Todas tienen acceso completo al panel, incluida la creación de otros administradores. Sus contraseñas se guardan con scrypt y sal aleatoria en MySQL, sin texto recuperable. Las sesiones usan tokens aleatorios, se guardan mediante hash y expiran en una hora. Cambiar `ADMIN_USERNAME` o `ADMIN_PASSWORD` invalida las sesiones del administrador principal; las cuentas adicionales tienen sesiones independientes. Un cambio del hash de contraseña o la desactivación de una cuenta en la base revoca sus sesiones. Los IDs de chofer se crean dentro del panel y sus PIN se almacenan con PBKDF2 y sal, nunca recuperables en texto.

## 4. Verificar el arranque

1. Abre `/`: deben aparecer la portada fija y los servicios.
2. Abre `/api/health`: debe responder `ok: true`. Un 503 indica que falta configuración o que no se pudo conectar MySQL; no devuelve contraseñas.
3. Abre `/control`: debe llevarte a `/control/login`. Entra con las variables administrativas.
4. Crea dos choferes y asigna una parada distinta a cada uno. Comprueba que solo vean su propio itinerario.
5. Envía una cotización de prueba y confirma que aparece en el panel.
6. Desactiva un chofer y confirma que pierde el acceso a sus tareas.

Si la portada abre pero las escrituras devuelven 403, revisa que `APP_URL` coincida exactamente con el dominio HTTPS de la página. Si hay un error de MySQL, verifica los nombres completos, la clave y el host `127.0.0.1`.

## Portada fija y video archivado

La portada muestra una imagen WebP de unos 59 KB y una versión móvil de unos 56 KB. El texto y los botones se renderizan sin esperar a la imagen. Ya no hay video, recorrido de scroll ni estado «Preparando el recorrido» en el inicio.

Los MP4 anteriores permanecen archivados en `assets/video-parts/`; el comando opcional `pnpm media:restore` permite recuperarlos manualmente. Los comandos de desarrollo y compilación ya no los reconstruyen y la página no descarga MP4. No hacen falta variables nuevas ni cambios de base de datos.

## Límites de esta migración

No copia datos, sesiones ni contraseñas desde ChatGPT Sites. La aplicación publicada en ChatGPT Sites conserva su propia base y su funcionamiento. Esta copia elimina la confianza en las cabeceras de identidad de Sites y usa autenticación propia. El chat mantiene respuestas guiadas; no hay rastreo en vivo ni modelo generativo.

La comprobación con la base real de Hostinger y el dominio provisional se realiza después de introducir los datos de tu alojamiento en hPanel. Una compilación local no certifica la conexión de producción.

Referencias oficiales: https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/ y https://www.hostinger.com/support/connecting-a-hostinger-mysql-database-to-a-node-js-application/

## Instalación en pnpm 11

El repositorio fija pnpm 11.24.0 y contiene `pnpm-workspace.yaml` con una política explícita `allowBuilds`. La cadena de ESLint y Drizzle ya no forma parte de las dependencias de esta aplicación: no es necesaria para compilar Next.js ni para las consultas MySQL. Esto elimina las dependencias esbuild/unrs-resolver que bloqueaban el primer despliegue con `ERR_PNPM_IGNORED_BUILDS`. Se mantiene la autorización concreta de `sharp` para las versiones que ejecutan instalación nativa.

No se necesita ejecutar una aprobación interactiva en hPanel ni habilitar scripts para todos los paquetes. Conserva pnpm y vuelve a desplegar la versión nueva de `main`; reintentar una compilación fijada al commit anterior no incorpora esta corrección. Los avisos de actualización de pnpm y paquetes obsoletos no son el error que detuvo la instalación.


## Postulaciones de choferes y documentos

La página `/trabaja-con-nosotros` recibe nombre, correo, teléfono, empresa opcional y los seis documentos obligatorios: W9, Operational Authority (MC / DOT), Current Insurance, Voided Check, CDL (Driver License) y Registration. El Certificate holder indicado es FREIGHTMASTER USA, 950 Houston Northcutt Blvd, Mount Pleasant, SC 29464.

Se aceptan PDF, JPG y PNG de hasta 3 MiB por archivo, con un límite total de solicitud de 19 MiB. Se comprueban extensión y firma del archivo, consentimiento, origen y límites de envío. Los documentos se descargan como adjuntos, nunca se ejecutan ni se muestran como páginas web. La validación de formato no es un análisis antivirus.

Las solicitudes y archivos se guardan en MySQL en `driver_applications` y `driver_application_documents`. Se conserva el contenido binario en la base, fuera de `public/`, para que un despliegue no lo elimine. Cada solicitud se confirma en una transacción junto con sus seis documentos. La capacidad de la base y sus copias debe contemplar este contenido. No se envían a la IA ni a servicios externos.

Las tablas faltantes se crean al conectar por primera vez, usando el mismo mecanismo de la aplicación. Para una importación manual de solo este módulo, selecciona la base de Freight Master en phpMyAdmin e importa `db/driver-applications.sql`. No incluye borrados. No necesitas variables nuevas ni acceso remoto a MySQL. Mantén las variables DB y APP_URL ya configuradas; si el host rechaza archivos grandes por tamaño de petición, ajusta el límite de entrada a al menos 19 MiB o carga documentos más pequeños. Cada inserción de documento ocupa un máximo de 3 MiB, por lo que `max_allowed_packet` debe admitirlo más el margen del protocolo.

En `/control`, la sección Solicitudes de choferes muestra las 100 solicitudes más recientes, sus contactos, estado y descargas individuales. Las rutas de consulta, cambio de estado y descarga verifican la sesión administrativa del servidor. Un ID o PIN de chofer no concede acceso a estas solicitudes. Los estados Nueva, En revisión, Contactado y Cerrada son para seguimiento manual; una postulación no crea automáticamente una cuenta de chofer.

Verificación del módulo: `pnpm test` comprueba el envío multipart, seis documentos, transacción y rollback, formato y tamaño, datos duplicados, consentimiento, origen, límites de envío y descargas administrativas. Las pruebas usan SQLite en memoria para ejecutar las consultas del módulo; la conexión MySQL de producción se valida en Hostinger.


## Usuarios administradores

Después de desplegar, ingresa con tu acceso actual en `/control/login`. En `/control`, busca Usuarios administradores y completa nombre, usuario, contraseña y confirmación. Una vez creado, el usuario podrá ingresar por la misma pantalla. Entrega las credenciales por un canal privado; el panel no permite consultar la contraseña guardada. Los nombres de usuario adicionales se guardan en minúsculas y no pueden repetir el usuario principal ni otro usuario existente.

Las tablas `admin_users` y `admin_user_sessions` se crean automáticamente con el mecanismo existente al conectar MySQL. No se modifican ni borran las tablas o sesiones anteriores. No hacen falta variables de entorno nuevas. Para importar manualmente solo estas tablas, usa `db/admin-users.sql` en la base de Freight Master. Mantén las variables `ADMIN_USERNAME` y `ADMIN_PASSWORD` para conservar el acceso principal y la comprobación de configuración.

La API `/api/control/admin-users` exige sesión administrativa; la creación también verifica el origen y limita los registros. La lista no devuelve hashes ni contraseñas. El inicio de sesión en `/api/admin/login` admite ambos tipos de cuenta y emite una cookie HttpOnly, SameSite=Strict, Secure en producción, con expiración de una hora. El cierre de sesión elimina el token en el servidor. Las pruebas del módulo ejecutan los manejadores reales con SQLite en memoria, incluyendo creación, duplicados, autenticación, expiración, revocación y cierre; la conexión al MySQL de Hostinger requiere comprobar el despliegue.


## Español e inglés

Despliega la versión nueva de `main`. Usa el selector Español / English del menú, la postulación o la administración para cambiar la interfaz. La elección se conserva con una cookie funcional; no hay nuevas variables, tablas ni importaciones SQL para este cambio. Las páginas se renderizan por petición para respetar la preferencia de cada visitante.

Para las respuestas propias de la empresa, entra a `/control` → Información del asistente público. Ahí puedes guardar ubicación y condiciones de seguridad en español y sus versiones en inglés. Si una versión inglesa está vacía, el chat conserva la información original con una indicación; no inventa traducciones de políticas ni modifica las instrucciones operativas del chofer.


## Panel por secciones

Después de desplegar, entra con el mismo usuario en `/control/login`. El menú abre páginas independientes de Choferes, Itinerarios, Postulaciones, Cotizaciones, Usuarios y Asistente público. En celular se abre con el botón de menú; también se puede cerrar con Escape. El resumen de `/control` permite entrar directamente a cada módulo. Se conserva la preferencia Español / English. Este cambio solo reorganiza las herramientas: no requiere importar SQL ni configurar variables nuevas.


## Ajustes para móviles

La portada usa un encabezado compacto y menú modal hasta 1100 px. Los campos se organizan en una columna en teléfonos, los controles de texto usan un tamaño legible de 16 px y los botones principales tienen áreas táctiles de al menos 44 px. Se contemplan los márgenes seguros de iPhone y pantallas pequeñas en horizontal. El chat se adapta al espacio disponible cuando aparece el teclado; conserva su botón de cierre y el campo para escribir. La portada fija evita la descarga de video y se conserva el acceso administrativo.

No hay variables nuevas. Consulta “Promociones y postulaciones por oportunidad” antes de desplegar esta rama.

## Promociones y postulaciones por oportunidad

La rama `feat/promotions-dashboard` añade el módulo bilingüe `/control/promociones`, anuncios públicos en `/oportunidades`, tarjetas destacadas en el inicio y detalles por URL. Los cambios de estado y contenido se guardan en MySQL y se consultan sin reconstruir el sitio. Las imágenes se guardan como BLOB en MySQL; se aceptan JPG, PNG y WebP verificados por firma, con límite de 5 MiB. Para reducir almacenamiento, sube imágenes optimizadas en WebP cuando sea posible.

Al primer acceso a MySQL, `db/mysql.sql` crea las tablas que faltan y agrega de forma condicional `company_id` y `promotion_id` a `driver_applications`. Esta migración es aditiva y no elimina registros. Las empresas iniciales son `FM Logistics Corp` (`fm-logistics`) y `Freight Master` (`freight-master`). El usuario configurado en `ADMIN_USERNAME` / `ADMIN_PASSWORD` conserva control de ambas empresas.

Las cuentas adicionales necesitan permisos explícitos antes de administrar promociones. En phpMyAdmin, encuentra su identificador y concede solo lo necesario. Ejemplo para permitir que `operaciones.fm` cree y edite borradores de FM Logistics:

```sql
SELECT id, username FROM admin_users WHERE username = 'operaciones.fm';
INSERT INTO admin_company_permissions
  (admin_user_id, company_id, can_create, can_edit, can_publish, can_edit_rate, can_archive)
VALUES
  ('PEGA_AQUI_EL_ID', 'fm-logistics', 1, 1, 0, 0, 0)
ON DUPLICATE KEY UPDATE
  can_create = VALUES(can_create), can_edit = VALUES(can_edit),
  can_publish = VALUES(can_publish), can_edit_rate = VALUES(can_edit_rate),
  can_archive = VALUES(can_archive);
```

Repite con `freight-master` o con los valores de permiso que correspondan. `can_publish` autoriza publicar, pausar y programar; `can_edit_rate` autoriza establecer o cambiar la tarifa; `can_archive` autoriza archivar. Los usuarios sin fila para una empresa no pueden crear ni editar allí.

El formulario público resuelve la oportunidad por `promotion_id` en el servidor, comprueba que siga publicada y recibiendo postulaciones, y toma la empresa responsable desde MySQL. La empresa escrita por el navegador no decide el destino. En el panel, el enlace **Postulaciones** filtra los registros por publicación. Los documentos siguen las seis reglas de `/trabaja-con-nosotros`; revisar documentos y actualizar el estado son acciones manuales.

Estados: `draft`, `scheduled`, `published`, `paused`, `expired` y `archived`. Una publicación programada se publica al llegar `starts_on` cuando el sitio vuelve a consultar promociones. Una publicación publicada con fecha `ends_on` pasada pasa a expirada en la siguiente consulta. Las fechas se comparan con UTC.

Verificación local en la rama de trabajo:

```sh
pnpm run typecheck
pnpm test
pnpm run build
```

Antes de aplicar en Hostinger, despliega esta rama en un entorno de vista previa con una base de staging; revisa carga y reemplazo de imágenes, programación, autorización por empresa, postulación, documentos y auditoría. No conectes staging a la base de producción para una prueba funcional.


## Seguro por empresa y revisión histórica

`company_insurance_settings` almacena Certificate Holder, domicilio y habilitación por empresa. La migración conserva exclusivamente para Freight Master los datos ya existentes: FREIGHTMASTER USA, 950 Houston Northcutt Blvd, Mount Pleasant, SC 29464. FM Logistics se crea sin datos y con `applications_enabled=0`. No se copian datos de otra empresa ni se generan valores faltantes. La API rechaza postulaciones si cualquiera de los dos campos está vacío o la habilitación no es 1, incluso si el anuncio admite solicitudes. La página pública oculta el formulario y explica el bloqueo.

Después de obtener y comprobar los datos oficiales de FM Logistics, un administrador principal debe configurar su fila en MySQL y habilitarla explícitamente. No utilices los valores ficticios de las pruebas. Para pausar de nuevo: `UPDATE company_insurance_settings SET applications_enabled=0 WHERE company_id='fm-logistics';`.

`driver_applications.company` conserva únicamente la empresa declarada por el chofer. `company_id` es la destinataria resuelta en el servidor (la página general recibe solicitudes nuevas para Freight Master). No se actualizan ni se asignan registros anteriores por coincidencias de nombre. Las solicitudes con `company_id IS NULL` están en la cola histórica restringida del panel: solo el administrador principal puede listarlas, descargar documentos o actualizar su seguimiento. No se infiere su destinataria.

`test-company-isolation.mjs` prueba con expedientes y PDF ficticios la consulta por empresa, descarga, combinación de identificadores ajenos, modificación de estados, cola histórica y bloqueo por datos oficiales incompletos. Son pruebas de integración con SQLite y dobles controlados; no certifican la conexión de Hostinger.

## Revisión de permisos y expedientes reutilizables

La edición de una promoción conserva su URL. El guardado de anuncio, imagen y auditoría usa una sola transacción MySQL; la imagen anterior solo se elimina cuando todo se confirma. Las imágenes de borradores, publicaciones pausadas, programadas, archivadas o vencidas requieren una sesión administrativa con permiso de edición para la empresa. No se debe usar el enlace directo a una imagen como autorización.

La migración agrega tres permisos con valor inicial cero a `admin_company_permissions`: `can_view_applications`, `can_review_applications` y `can_download_documents`. Se conceden por empresa de forma independiente a `can_create`, `can_edit`, `can_publish`, `can_edit_rate` y `can_archive`. Un operador con permisos de borrador no ve ni descarga documentos. Concede solo los permisos necesarios en phpMyAdmin y vuelve a iniciar sesión si cambias credenciales. La cola sin `company_id` continúa reservada al administrador principal.

Los choferes registrados pueden iniciar sesión con su ID y PIN, enviar documentos nuevos y marcar **Guardar nuevas versiones**. Deben indicar una fecha de vigencia para cada archivo nuevo. Cada versión queda ligada a su identidad; el seguro se vincula además a la empresa destinataria. En una postulación posterior pueden marcar **Autorizo reutilizar** y omitir los archivos que estén vigentes. El servidor resuelve la identidad desde la sesión y copia una instantánea de cada documento a la solicitud, junto con el identificador de versión y la fecha de consentimiento. Una sesión iniciada antes de esta actualización debe renovarse para que su cookie llegue al endpoint de postulaciones.

Las dos empresas tienen Certificate Holders distintos. La postulación de FM Logistics permanece deshabilitada hasta que se registren sus datos oficiales y se active explícitamente `company_insurance_settings`. Nunca uses los valores ficticios de las pruebas para esa configuración.

`test-promotion-write.mjs` comprueba en una base SQLite temporal el orden de inserción frente a la clave foránea, la reversión transaccional, la conservación de la imagen anterior y la estabilidad del slug. Para verificar MySQL en staging, usa una base exclusiva y los comandos al final de este documento. Repite `pnpm run typecheck`, `pnpm test` y `pnpm run build` antes de revisar el PR. La prueba MySQL se ejecutó el 30 de diciembre de 2026 sobre una base separada creada para staging, con datos ficticios y rollback; la base vinculada al despliegue de `main` no se modificó.

## Acceso por módulo y empresa

La migración crea `admin_module_permissions` y agrega de forma aditiva `drivers.company_id` y `quotes.recipient_company_id`. Los valores anteriores quedan `NULL`: solo la cuenta principal puede verlos o modificarlos. No se atribuyen por el nombre escrito por un chofer o cliente. Los choferes nuevos se registran para una empresa elegida por un administrador autorizado. Las cotizaciones nuevas del formulario público de Freight Master se vinculan a `freight-master` en el servidor; un valor enviado por el navegador no cambia ese destino. Los itinerarios heredan la empresa del chofer asignado y el servidor comprueba tanto la parada anterior como el chofer de destino al editar.

Las cuentas personales no reciben permisos de choferes, itinerarios, cotizaciones, usuarios ni ajustes por tener acceso a promociones. `can_view` y `can_manage` se conceden por separado para `drivers`, `itineraries` y `quotes`. La gestión de usuarios y los ajustes del asistente público siguen reservados a la cuenta principal porque esos ajustes históricos son globales. El menú y las páginas ocultan los módulos no concedidos; las API verifican los mismos permisos. Ejemplo para un operador de itinerarios de Freight Master:

```sql
INSERT INTO admin_module_permissions
  (admin_user_id, company_id, module_name, can_view, can_manage)
VALUES
  ('PEGA_AQUI_EL_ID', 'freight-master', 'itineraries', 1, 1)
ON DUPLICATE KEY UPDATE can_view=VALUES(can_view), can_manage=VALUES(can_manage);
```

Si necesita ver la lista de choferes para asignar paradas, `itineraries.can_view` ya permite consultar sus nombres e identificadores de esa empresa. Para administrar altas y accesos de choferes, concede además `drivers` con `can_view=1, can_manage=1`. Para cotizaciones, concede `quotes` con `can_view=1`; el formulario público es el único creador de cotizaciones. Revisa filas existentes antes de conceder acceso. La migración no cambia el seguro ni habilita solicitudes de FM Logistics.

Las publicaciones `published` y `scheduled` requieren `can_publish` incluso cuando se modifica únicamente texto, imagen, fecha o visibilidad. Un operador con permisos de borrador puede crear y editar anuncios `draft`, o duplicar uno para trabajar en una nueva copia. Una tarifa vacía normaliza moneda y unidad; la unidad no se exige sin precio. La política se comprueba de nuevo dentro de la transacción con bloqueo de la fila para evitar una edición simultánea después de publicar.

Para comprobar en staging, usa registros y documentos ficticios de ambas empresas y uno histórico sin empresa. Verifica que un operador de promociones sin filas en `admin_module_permissions` recibe 403 en `/api/control`, `/api/itinerary`, `/api/control/admin-users` y sus páginas; que los usuarios de FM Logistics no ven ni alteran datos de Freight Master; y que la cuenta principal conserva la cola histórica. `scripts/test-module-access.mjs` cubre estas rutas con SQLite y datos ficticios, pero **no sustituye** la ejecución contra MySQL de staging.

`pnpm staging:verify` aplica las migraciones aditivas a la base indicada por `STAGING_DB_HOST`, `STAGING_DB_PORT` (opcional), `STAGING_DB_USER`, `STAGING_DB_PASSWORD` y `STAGING_DB_NAME`, con `STAGING_CONFIRM=fictional-only`. Usa una base exclusiva de staging. El script comprueba columnas, permisos, claves foráneas, expedientes ficticios, cola histórica y aislamiento de consultas; inserta datos solo dentro de una transacción que revierte y verifica que no queden registros de prueba. No configures estas variables hacia producción.

## Experiencia de oportunidades, eliminación y seguimiento

La rama `feat/opportunities-experience-tracking` rediseña las tarjetas y el detalle con componentes compartidos con la vista previa del editor. El formulario del panel tiene cuatro pasos, borrador y previsualización. Las publicaciones publicadas y programadas siguen requiriendo `can_publish` para cualquier cambio. La lista habitual y los endpoints públicos omiten `deleted_at IS NOT NULL`; el filtro **Ver eliminadas** se limita a la cuenta principal y a administradores con `can_edit`, `can_publish` y `can_archive` de esa empresa.

La eliminación pide un PIN de seis dígitos generado por el servidor. Se guarda solo su HMAC, ligado al token de sesión, publicación, desafío y acción. Expira a los cinco minutos, admite hasta cinco errores y se consume al confirmar. La operación marca `promotions.deleted_at` y `deleted_by`, inserta auditoría y conserva `promotion_media`, `driver_applications`, sus documentos e historial. El PIN no reemplaza los permisos de la sesión.

La migración es aditiva e idempotente: `promotions.deleted_at`, `deleted_by`, índice `promotion_deleted`, tabla `promotion_delete_challenges`; `driver_applications.tracking_number` con índice `UNIQUE`; y `driver_application_status_history`. Al iniciar con MySQL, la aplicación agrega columnas faltantes y asigna folios aleatorios a registros antiguos sin modificar empresa, promoción, documentos ni estado. Los antiguos sin `company_id` reciben prefijo `REV` y permanecen exclusivamente en la cola principal. No infieras empresa a partir de `driver_applications.company`.

Las solicitudes nuevas reciben el folio dentro de la misma transacción que los seis documentos y el primer evento de estado. El formato usa prefijo `FM` o `FML`, año y 80 bits aleatorios; la clave única y cinco reintentos resuelven una colisión excepcional. La confirmación permite copiarlo. `/seguimiento` limita intentos, responde `no-store` y muestra solo estado y fechas. **Cerrada** significa fin de revisión, no aceptación. Los cambios de estado del panel registran actor, estado anterior, nuevo y fecha. No se encontró un proveedor transaccional de correo configurado; esta rama no envía mensajes.

Para revisar en Hostinger, prepara una instalación de vista previa con una base MySQL separada y documentos ficticios. Configura sus `DB_*` solo en ese entorno, ejecuta `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm build` y `pnpm staging:verify` con las variables `STAGING_DB_*` anteriores. El último comando ejecuta la migración dos veces, comprueba índice único, aislamiento por empresa, clave foránea de imagen, eliminación lógica con solicitud conservada y rollback. Para la prueba de navegador se usa `node scripts/test-browser-experience.mjs` con `.env.local` apuntando exclusivamente a la base ficticia de staging y un servidor local en `http://localhost:3217`. Ese script genera capturas en `docs/screenshots/opportunities` y deja registros ficticios en staging; no lo ejecutes con datos reales. Retira después cualquier regla temporal de MySQL remoto.

Las capturas incluyen [inicio](docs/screenshots/opportunities/home-desktop.png), [listado](docs/screenshots/opportunities/listing-desktop.png), [detalle](docs/screenshots/opportunities/detail-desktop.png), [detalle móvil](docs/screenshots/opportunities/detail-mobile.png), [editor móvil](docs/screenshots/opportunities/dashboard-wizard-mobile.png), [confirmación](docs/screenshots/opportunities/confirmation-mobile.png), [seguimiento](docs/screenshots/opportunities/tracking-mobile.png) y [eliminación](docs/screenshots/opportunities/delete-confirmation-desktop.png). No se fusiona esta rama ni se despliega en producción hasta la revisión del PR.
