# Celaya Side Quests

Tus pendientes convertidos en misiones estilo GTA, con el mapa real de Celaya, tu GPS en vivo y la ruta hasta cada misión.

## Cómo subirla gratis (GitHub Pages, unos 5 minutos)

El GPS solo funciona si la app se abre desde un link **https**. Por eso hay que subirla.

1. Entra a github.com con tu cuenta (o crea una).
2. Toca **New repository**, ponle de nombre `sidequests`, déjalo en **Public** y crea el repositorio.
3. Toca **uploading an existing file** y sube TODOS los archivos de esta carpeta, sin cambiar sus nombres: `index.html`, `app.js`, `sw.js`, `manifest.webmanifest` y los 3 íconos `.png`. Luego toca **Commit changes**.
   - Desde el cel es más fácil subir con la opción "Escritorio" del navegador. Si se te complica, súbelo desde una compu.
4. Ve a **Settings → Pages**. En "Branch" elige `main` y `/ (root)` y guarda.
5. Espera 1 o 2 minutos. Tu app queda en `https://TU-USUARIO.github.io/sidequests/`.
6. Ábrela en el cel. Usa **Agregar a pantalla de inicio**: en Chrome, desde el menú ⋮; en iPhone, desde Compartir en Safari. Así queda como app.

La primera vez toca **ACTIVAR GPS Y JUGAR** y acepta el permiso de ubicación.

## Cómo se usa

- **+** amarillo: nueva misión. Le pones tipo, fecha, lugar (buscar, donde estás o en el mapa) y, si te paga dinero de verdad, cuánto y a qué bolsillo entra.
- **Mantén presionado el mapa** para crear una misión justo ahí.
- Toca una misión, luego **Activar misión y ruta**: te traza la ruta amarilla y te dice cuánto falta. Al llegar, el cel vibra.
- **Completar**: sale MISSION PASSED. Ganas RP (respeto) y subes de rango. Si la entregas a tiempo, te dan 50% más.
- **Estrellas**: se prenden con las misiones vencidas.
- Botón de capas: cambia entre **Noche (estilo juego)**, **Calles** y **Satélite**.
- **Abrir en Google Maps**: manda la misión a Google Maps para navegar con voz.

## Conexión con Mis Bolsillos

Las dos apps viven en lugares distintos, así que se conectan copiando y pegando un código:

1. Completas una misión que te paga dinero. Toca la pantalla de MISSION PASSED o la cartera, y luego **Copiar y abrir Mis Bolsillos**.
2. En Mis Bolsillos, en la sección **Misiones**, pega el código y toca **Cobrar recompensas**. El dinero entra al bolsillo que elegiste. Si pegas el mismo código dos veces, no se cobra doble.
3. Ahí mismo toca **Copiar saldo para Misiones**, regresa al juego y pégalo en **Actualizar saldo**. Arriba a la derecha verás tu dinero real en verde.

## Bueno saber

- Mapa: OpenStreetMap vía OpenFreeMap, con imágenes de satélite de Esri. Rutas: OSRM (en carro y aproximadas). Búsqueda de lugares: Nominatim.
- Tus misiones se guardan en ese cel y en ese navegador. En Ajustes puedes **Copiar respaldo** y restaurarlo en otro lado.
- Si cambias algún archivo y no ves el cambio, cierra la app y vuelve a abrirla.
