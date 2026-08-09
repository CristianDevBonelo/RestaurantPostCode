# figma-make-app

Proyecto con React + Vite + Tailwind CSS ejecutándose dentro de Figma Make.

## Servidor de desarrollo

Un servidor de desarrollo Vite ya está **ejecutándose** en `$PORT` (8443 por defecto). No necesitas iniciarlo manualmente.

- URL de vista previa: el usuario puede acceder a la app desde el panel de preview.
- Recarga en caliente: los cambios en los archivos se reflejan inmediatamente.

## Estructura del proyecto

Esta es la estructura canónica del proyecto. Comienza por los archivos relevantes para la tarea. Solo sigue imports o inspecciona otros archivos cuando sea necesario, cuando falte una ruta documentada o cuando el repositorio contradiga esta guía.

- `src/main.tsx` - Punto de entrada de React; importa `src/index.css` y monta `src/App.tsx` en el elemento `#root`.
- `src/App.tsx` - Componente principal de la aplicación y punto de partida habitual para trabajo de interfaz.
- `src/index.css` - Punto de entrada global de CSS e import de Tailwind CSS v4.
- `index.html` - Shell HTML de Vite que contiene `#root` y carga `src/main.tsx`.
- `package.json` - Dependencias del proyecto y scripts de compilación, desarrollo, vista previa y formato.
- `vite.config.ts` - Configuración de Vite con React, Tailwind CSS v4, plugins de Figma Make y alias `@` para `src`.
- `.mise.toml` - Versiones de herramientas para Node.js y pnpm.

## Dependencias

- Runtime: React 19 y React DOM 19.
- Estilos: Tailwind CSS v4 con el plugin `@tailwindcss/vite`.
- Herramientas de compilación: Vite 8, TypeScript 5.7 y `@vitejs/plugin-react`.
- Formato: oxfmt.

## Estilos

Este proyecto usa **Tailwind CSS v4** mediante el plugin `@tailwindcss/vite` configurado en `vite.config.ts`. `src/index.css` importa Tailwind con `@import 'tailwindcss';`. Usa utilidades Tailwind directamente en JSX y coloca el CSS global o la personalización de tema de Tailwind v4 en `src/index.css`. Este scaffold no necesita archivo de configuración Tailwind ni PostCSS.

`src/main.tsx` importa `src/index.css`, por lo tanto la configuración global de tipografías debe ir en `src/index.css`. Mantén primero las sentencias `@import` y luego agrega reglas `@font-face` o fuentes por defecto.

## Calidad de código

- Usa comillas dobles en cadenas que contengan apóstrofes (`"We're here to help"`) o escápalos si están en comillas simples. Un apóstrofe sin escapar en comillas simples rompe la compilación.
- Asegura que las etiquetas JSX estén cerradas y que las llaves estén balanceadas.
- Exporta los componentes como exportaciones por defecto.
