# Trolebús Pullman Standard 814 · Valparaíso (WebGL / Three.js)

Croquis arquitectónico isométrico interactivo en **WebGL / Three.js** del histórico trolebús eléctrico **Pullman Standard 814** de Valparaíso, Chile, con estética de acuarela y tinta inspirada en ilustración técnica patrimonial.

Demo en línea: [troley.ochovio.cl](https://troley.ochovio.cl/)

## Características principales

- **Proyección ortográfica isométrica y vistas dedicadas**: `Isométrica`, `Alzado`, `Cabina` y `Motor`, además de control de zoom `+` / `−` y órbita libre con `OrbitControls`.
- **Shaders GLSL de acuarela y tinta**: lavado orgánico 3D en pigmentos, acumulación en bordes, achurado y punteado en sombras, contornos de silueta (`BackSide`) y aristas arquitectónicas (`EdgesGeometry`).
- **Modelo 3D detallado del Pullman Standard 814**:
  - Piso elevado con cajas de escalera empotradas de **dos peldaños** en ambas puertas.
  - Distribución interior con banquetas longitudinales sobre los cuatro pasa-ruedas, asientos dobles en el salón y banqueta corrida de ancho completo en el fondo.
  - Motor eléctrico **G.E. 43 CX** y banco de contactores alojados en el voladizo trasero bajo la línea de ventanas.
  - Techo abovedado continuo, ventanas superiores *standee*, puerta delantera de 4 hojas con paños vidriados superiores e inferiores, troles/plumas de 520V CC y recuperadores traseros.
- **Animación y seguridad**: apertura/cierre de puertas plegables y bloqueo automático que cierra las puertas antes de iniciar `En Marcha`, desplazando ruedas, calzada de adoquines y postes de catenaria de forma sincronizada.
- **Calzada de adoquines y entorno real de Valparaíso**: calle dibujada a tinta de doble ancho del vehículo acompañada por edificios, plazas y calles transversales reales de **Av. Pedro Montt** (desde Plaza de la Victoria hacia Av. Argentina) generados desde datos de OpenStreetMap con desvanecimiento suave hacia el papel.
- **Paletas e idiomas**: 3 paletas (`Verde 1953`, `Azul 715`, `Tinta`), panel de ajustes de trazo, exportación a PNG y selector en **5 idiomas** (`ES`, `EN`, `DE`, `FR`, `PT`), con ficha histórica replegable optimizada para móvil.

## Estructura del proyecto

- `index.html` — Estructura de la lámina, controles y carga de Three.js `0.170.0` vía `importmap`.
- `styles.css` — Diseño editorial sobre papel de algodón y adaptación móvil.
- `models/pullman814.glb` — Modelo 3D optimizado para WebGL (exterior base de RP 911 ® adaptado en Blender con interior patrimonial y pivotes articulados).
- `js/shaders.js` — Shaders GLSL de acuarela, contornos y paletas de color.
- `js/trolleyModel.js` — Carga de `pullman814.glb`, inyección de materiales acuarela/tinta, animación de puertas/ruedas, rotulación y puntos de anotación.
- `js/environment.js` — Calzada de adoquines en shader, sombra de acuarela y catenaria móvil.
- `js/valpoCity.js` — Generación procedural en acuarela y tinta del corredor real de Av. Pedro Montt (Valparaíso) a partir de OpenStreetMap.
- `data/valparaiso_pedro_montt.json` — Huellas reales de edificios, plazas, árboles y cruces viales extraídos de OpenStreetMap.
- `js/i18n.js` — Diccionario completo en español, inglés, alemán, francés y portugués.
- `js/main.js` — Escena WebGL, cámara ortográfica, transiciones, bloqueo de marcha e interfaz.
- `ATTRIBUTION.md` — Créditos y atribución detallada del modelo 3D.

## Ejecución local

Al usar ES modules nativos (`<script type="importmap">`), basta con servir la carpeta mediante cualquier servidor HTTP estático (por ejemplo):

```bash
npx serve .
# o con Python:
python -m http.server 3000
```

## Créditos y Atribución

- Proyecto web realizado por [OCHOVIO](https://ochovio.com) y Google Gemini desde Valparaíso, Chile ([Ko-Fi](https://ko-fi.com/ochovio)).
- Modelo 3D "Trolleybus Pullman Standard" creado por RP 911 ®, obtenido desde [3D Warehouse](https://3dwarehouse.sketchup.com/tos) (conforme a las condiciones de uso de la plataforma).
- Datos cartográficos de edificios, plazas y calles de Valparaíso: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (licencia ODbL).
- Consulta más detalles en [ATTRIBUTION.md](./ATTRIBUTION.md).

## Licencia

El código de la aplicación web se distribuye bajo licencia **MIT**. Consulta [LICENSE](./LICENSE) y [ATTRIBUTION.md](./ATTRIBUTION.md) para más detalles.
