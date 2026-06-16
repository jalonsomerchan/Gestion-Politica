#Proyecto : "Crisis de Gobierno"(Documentación del Sistema)

## 1. Descripción del Juego
**Crisis de Gobierno** es un juego de cartas táctico para móviles donde el jugador asume el rol de un Líder de Gobierno. El objetivo es gestionar la **Popularidad** (rango de -10 a 10) y la **Estabilidad Parlamentaria** mientras atraviesas diversos escenarios políticos.

*   **Plataforma:** Web (Mobile-first).
*   **Tecnología:** JavaScript nativo / Astro, Tailwind CSS v4.
*   **Estética:** Dark Mode, diseño minimalista, indicadores de estado estilo dashboard.

---

## 2. Mecánicas Principales
El juego se desarrolla por turnos. En cada turno, el jugador debe:

1.  **Revelar Evento:** Se descubre una carta de evento que modifica el estado actual (Popularidad, reglas o duración).
2.  **Robar Carta:** El jugador toma una carta de acción del mazo para añadirla a su mano.
3.  **Acción Obligatoria:** El jugador debe jugar **obligatoriamente** una carta de acción de su mano.
4.  **Resolución:** Se calcula el impacto en la Popularidad y el tiempo restante de legislatura.

---

## 3. Estructura de Datos

### Cartas de Acción (`actionCards.json`)
Cada carta permite al jugador influir en su entorno:

| Campo | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | String | Identificador único. |
| `name` | String | Nombre de la acción. |
| `popularityImpact` | Int | Valor que suma o resta a la popularidad (-10 a 10). |
| `turnModifier` | Int | Modificador de la duración total del juego. |
| `tags` | Array | Categorías (e.g., `media`, `politics`, `economy`). |

### Cartas de Evento (`eventCards.json`)
Cartas de entorno que alteran las condiciones de juego:

| Campo | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | String | Identificador único. |
| `immediateImpact` | Int | Impacto directo inmediato en popularidad. |
| `ruleChange` | Object | Restricciones temporales (tipo, objetivo y duración). |
| `rarity` | String | Frecuencia de aparición. |

---

## 4. Reglas de Juego y Lógica
*   **Límites de Popularidad:** La popularidad está restringida al rango `[-10, 10]`. Se aplicará un *clamp* matemático tras cada resolución (`Math.max(-10, Math.min(10, val))`).
*   **Condición de Victoria/Derrota:** 
    *   **Derrota:** Popularidad llega a -10 (Caída del gobierno).
    *   **Victoria:** Sobrevivir hasta que el contador de turnos llegue a 0.
*   **Gestión de Eventos:** Si una carta de evento impone un `ruleChange`, el motor debe gestionar un contador de turnos activo en el `gameState` para desactivar la restricción automáticamente al expirar.

---

## 5. Roadmap de Implementación (MVP)

1.  **Motor de Estado:** Crear un objeto `gameState` global que contenga `popularity`, `turnCount`, `hand` y `activeEvents`.
2.  **Gestión de Mazos:** Implementar funciones de barajado (*shuffle*) y reparto (*pop* del array de cartas).
3.  **UI de Juego:**
    *   Dashboard superior con indicador de popularidad (Gradiente dinámico).
    *   Grid para la mano del jugador.
    *   Panel central para la carta de evento activa.
4.  **Lógica de Interacción:** Eventos `touchstart` para jugar cartas y animaciones de entrada/salida mediante clases de Tailwind.

---

> **Nota Técnica:** Priorizar el uso de **CSS Grid/Flexbox** para asegurar que el área de toque de las cartas sea siempre superior a 44px, garantizando una excelente experiencia en dispositivos móviles.