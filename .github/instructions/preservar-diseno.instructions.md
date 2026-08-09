---
description: "Use when modifying React screens, shared UI components, styling, layout, or frontend behavior in this POS project. Preserves the current visual design, spacing, structure, typography, and interaction patterns unless the user explicitly requests a redesign."
applyTo: "src/**/*.{ts,tsx,css}"
---
# Regla de Oro: Preservar el Diseno

- No cambies layout, jerarquia visual, colores, espaciados, tipografia, tamanos, bordes ni estructura de navegacion salvo instruccion explicita del usuario.
- No reemplaces componentes visuales existentes si la funcionalidad puede integrarse detras de la UI actual.
- Mantén las pantallas existentes como cascaron funcional y cambia primero estado, dominio, persistencia y API.
- Si una necesidad funcional exige un cambio visual minimo, debe ser incremental, consistente con el patron actual y nunca un rediseño.
- Prioriza nuevos hooks, stores, contextos, servicios, endpoints y validaciones antes que cambios esteticos.
