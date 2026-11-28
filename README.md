# MenteWiki

Wiki de psicología y bienestar (HTML + CSS + JavaScript) con Firebase.

## Archivos

- `index.html`: estructura de la página.
- `styles.css`: estilos.
- `app.js`: lógica de la wiki.
- `firebase-config.js`: configuración de tu proyecto de Firebase.
- `firestore.rules`: reglas de seguridad (se pegan en la consola de Firebase, no se suben a GitHub).

## Roles

| Rol | Puede |
|---|---|
| Usuario | Comentar, tener perfil (foto, descripción), borrar sus comentarios |
| Moderador | Lo anterior + publicar artículos, editar/borrar los suyos, borrar cualquier comentario |
| Administrador | Todo: personalizar el sitio, fijar artículos en la portada, subir imágenes, editar cualquier artículo, cambiar roles |

La cuenta con el UID indicado en `app.js` (`SUPER_UID`) y en las reglas es siempre administradora y no se puede degradar.

## Configuración de Firebase

1. **Authentication → Método de acceso**: activa Correo/contraseña.
2. **Firestore Database**: crea la base de datos.
3. **Firestore → Reglas**: pega el contenido de `firestore.rules` y pulsa Publicar.
4. **Authentication → Configuración → Dominios autorizados**: agrega `TU-USUARIO.github.io`.
5. Pega tu `firebaseConfig` en `firebase-config.js`.

## Uso

- Cualquier visitante puede registrarse (botón **Registrarse**) y comentar.
- Como administrador, en la barra amarilla tienes: **+ Artículo**, **+ Sección**, **Apariencia e imágenes** (imagen de portada, logotipo, colores, altura), **Textos**, **Menú**, **Usuarios** (cambiar roles) y **Exportar** (respaldo JSON).
- Para fijar artículos en la portada: **Fijar artículo** en la sección Destacados, o el botón en el propio artículo. Se pueden mover con ◀ ▶ y quitar con ✕ (máximo 5).
- Las imágenes se guardan dentro de Firestore (reducidas automáticamente), así que no necesitas Firebase Storage.

## Formato de los artículos

```
## Subtítulo
Un párrafo con **negritas** y un [enlace](https://ejemplo.com).

- Primera viñeta
- Segunda viñeta

![Pie de foto](img:ID)   <- se inserta con el botón 🖼 Imagen
```
