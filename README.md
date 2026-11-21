# MenteWiki

Wiki estática de psicología y bienestar (HTML + CSS + JavaScript, sin dependencias).
Incluye menú lateral plegable, buscador, artículos por categoría y un modo administrador
para editar todo desde la propia página.

## Publicar en GitHub Pages

1. Crea un repositorio nuevo en GitHub y sube `index.html`, `styles.css`, `app.js` y este `README.md`.
2. Ve a **Settings → Pages**.
3. En **Source** elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`.
4. Guarda. En uno o dos minutos tu sitio estará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

Para probarlo en local basta con abrir `index.html` en el navegador.

## Modo administrador

- Pulsa **Iniciar sesión** (arriba a la derecha).
- Usuario: `admin` · Contraseña: `admin`
- Podrás:
  - **Publicar, editar y eliminar artículos** (con botones para insertar viñetas, subtítulos y negritas).
  - **Añadir, editar, reordenar y eliminar secciones** de la página de inicio, con texto y viñetas.
  - **Editar los textos del sitio**: nombre, título principal, subtítulo, buscador y pie de página.
  - **Editar el menú**: enlaces rápidos, categorías y subcategorías.
  - **Exportar / importar** un respaldo en JSON y **restablecer** el contenido de ejemplo.
- Dentro de "Textos del sitio" puedes cambiar el usuario y la contraseña.

### Formato de los artículos

```
## Subtítulo
Un párrafo normal con **negritas**.

- Primera viñeta
- Segunda viñeta
```

## Limitaciones importantes (léelas)

GitHub Pages solo sirve archivos estáticos, no tiene servidor ni base de datos. Por eso:

- **Los cambios se guardan en el navegador (localStorage)** de quien edita. Son permanentes en ese
  navegador, pero **los demás visitantes no los ven**, y si borras los datos del navegador se pierden.
- Para pasar tus cambios a otro equipo o dejarlos como contenido oficial, usa **Exportar** y
  **Importar**, o copia el contenido a la constante `defaults` de `app.js` y vuelve a subirlo.
- El login `admin / admin` es **solo de interfaz**: cualquiera que lea el código puede ver la contraseña.
  No guardes información sensible.

Si quieres que los cambios sean compartidos por todos los visitantes con un login seguro, necesitas un
backend (por ejemplo Firebase, Supabase o un servidor propio). El código está organizado para poder
sustituir las funciones `load()` y `save()` de `app.js` por llamadas a una API.
