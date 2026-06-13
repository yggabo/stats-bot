# Stats Bot para Discord (Node.js + Discord.js v14 + API-Football)

Stats Bot es un bot independiente de Discord diseñado para proporcionar información completa, detallada y fácilmente verificable sobre partidos de fútbol. Su objetivo principal es facilitar a los revisores de apuestas/bingo la validación rápida de predicciones sin salir de la interfaz de Discord, utilizando exclusivamente la API de **API-Football (API-Sports)**.

---

## 🚀 Características Principales

*   **Sin ingreso de IDs manuales**: Utiliza el sistema de **autocomplete** de Discord.js v14 para sugerir partidos según el texto ingresado.
*   **Comandos optimizados**: Agrupados bajo comandos de alta utilidad para evitar la fragmentación.
*   **Paginación interactiva**: El comando de detalle utiliza botones interactivos para desplazarse por múltiples secciones.
*   **Caché local JSON persistente**: Optimiza el consumo de la API guardando las respuestas locales durante **1 hora** en archivos JSON dedicados.
*   **Validaciones Automáticas**: Comprobación directa de predicciones comunes (ej. más de 2.5 goles, más de 8.5 córners, ambos marcan, gol antes del minuto 10/20, VAR, tarjetas rojas, etc.).

---

## 📁 Estructura del Proyecto

```text
stats-bot/
├── commands/
│   ├── partidoHoy.js       # Subcomando: /partido hoy
│   ├── partidoRevisar.js   # Subcomando: /partido revisar [partido]
│   ├── partidoDetalle.js   # Subcomando: /partido detalle [partido]
│   └── jugador.js          # Comando:    /jugador [partido] [nombre]
│
├── services/
│   ├── apiFootball.js      # Instancia centralizada de Axios
│   ├── fixturesService.js  # Lógica de fetching de partidos y fecha
│   ├── playersService.js   # Búsqueda y análisis de jugadores
│   └── formatterService.js # Parseo de estadísticas y validaciones rápidas
│
├── utils/
│   ├── cacheManager.js     # Manejo de persistencia JSON de caché
│   ├── embedBuilder.js     # Helper de estética de embeds
│   ├── autocomplete.js     # Sugerencias de autocomplete para Discord
│   └── helpers.js          # Utilidades generales (fechas, formateo de texto)
│
├── data/
│   ├── cache.json          # Caché general
│   ├── fixtures.json       # Caché de fixtures por fecha/ID
│   └── players.json        # Caché de estadísticas de jugadores
│
├── deploy-commands.js      # Script de registro de slash commands
├── index.js                # Archivo principal de ejecución
├── package.json            # Dependencias y scripts
└── .env                    # Configuración de variables de entorno
```

---

## 🛠️ Instalación y Configuración Local

### 1. Requisitos Previos
*   **Node.js v16.11.0 o superior** (requerido por Discord.js v14).
*   Una cuenta de desarrollador de Discord y un bot creado en el [Discord Developer Portal](https://discord.com/developers/applications).
*   Una API Key de [API-Football (API-Sports)](https://dashboard.api-sports.io/).

### 2. Configurar Variables de Entorno
Crea o edita el archivo `.env` en la raíz del proyecto con la siguiente estructura:

```env
DISCORD_TOKEN=tu_token_de_discord
CLIENT_ID=id_de_tu_aplicacion_bot
API_FOOTBALL_KEY=tu_api_key_de_api_football
```

### 3. Instalar Dependencias
Ejecuta el siguiente comando para instalar las librerías necesarias:

```bash
npm install
```

### 4. Registrar Comandos de Aplicación (Slash Commands)
Antes de iniciar el bot, debes registrar los comandos de barra diagonal (`/`) en los servidores de Discord donde se encuentre tu bot. Ejecuta:

```bash
node deploy-commands.js
```

### 5. Iniciar el Bot
Una vez registrados los comandos, inicia el bot:

```bash
node index.js
```

---

## 🎮 Comandos de Barra Diagonal (`/`)

### 1. `/partido hoy`
Muestra una lista de todos los partidos del día actual obtenidos de la API (en formato `ID | Equipo Local vs Equipo Visitante`), incluyendo hora, liga y estado en vivo.
*   **Uso**: `/partido hoy`

### 2. `/partido revisar [partido]`
Proporciona un panel de revisión rápido diseñado específicamente para validar bingos. 
*   **Parámetro**: `partido` (con autocomplete interactivo de partidos recientes entre ayer y los próximos 3 días).
*   **Información**: Marcador al descanso y final, estadísticas de posesión, córners, tiros, y una lista de validaciones rápidas con emojis de éxito (✅) o error (❌).

### 3. `/partido detalle [partido]`
Muestra información a nivel experto de un encuentro con navegación interactiva de botones (`◀️ Anterior` y `▶️ Siguiente`).
*   **Parámetro**: `partido` (autocomplete).
*   **Páginas**:
    1.  **Resumen**: Datos de estadio, árbitro, marcador final, y MVP.
    2.  **Estadísticas de Equipo**: Tabla detallada de tiros, faltas, precisión de pase, etc.
    3.  **Alineaciones**: Formaciones iniciales, suplentes y entrenadores de ambos clubes.
    4.  **Estadísticas de Jugadores**: Calificación de desempeño y minutos jugados.
    5.  **Eventos**: Cronología total del partido (Goles, Tarjetas, Sustituciones y VAR).

### 4. `/jugador [partido] [jugador]`
Permite buscar el rendimiento exacto de un jugador específico en un encuentro deportivo.
*   **Parámetros**:
    *   `partido` (autocomplete).
    *   `jugador` (Nombre del jugador a buscar, p.ej. *Mbappé*).
*   **Información**: Minutos jugados, rating global, tiros, tiros a puerta, pases y precisión, regates, faltas, tarjetas y estadísticas de penaltis.

---

## 💾 Sistema de Caché

Para optimizar el uso de llamadas a la API (especialmente en planes gratuitos o limitados), el bot implementa un gestor de caché local:
*   Se guarda cada petición a la API con un sello de tiempo.
*   **TTL (Time-to-Live)**: 1 hora (3,600,000 ms).
*   Si se realiza una solicitud de un partido o fecha en el lapso de una hora, el bot devolverá la versión local almacenada en `data/fixtures.json` o `data/players.json`, reduciendo a cero las llamadas a la API durante ese tiempo.

---

## ☁️ Guía de Despliegue en Railway

[Railway](https://railway.app) es ideal para desplegar bots de Node.js por su facilidad de configuración.

### 1. Preparar el Repositorio
Sube tu código a un repositorio privado o público en GitHub (asegúrate de que `.env` esté agregado a tu `.gitignore` para no subir tus tokens).

### 2. Crear un Proyecto en Railway
1.  Inicia sesión en Railway con tu cuenta de GitHub.
2.  Haz clic en **New Project** y selecciona **Deploy from GitHub repo**.
3.  Elige tu repositorio de `stats-bot`.

### 3. Configurar Variables de Entorno en Railway
En la pestaña **Variables** del servicio en Railway, agrega las siguientes variables de entorno idénticas a tu `.env` local:
*   `DISCORD_TOKEN`
*   `CLIENT_ID`
*   `API_FOOTBALL_KEY`

### 4. Comando de Inicio (Start Command)
Railway detectará el proyecto de Node.js y leerá el comando `npm start` de tu `package.json`. Asegúrate de que el script de inicio esté configurado en `package.json` (por ejemplo, `"start": "node index.js"`).
Si deseas que Railway despliegue los comandos automáticamente en cada subida de código, puedes configurar tu comando de inicio en Railway como:
```bash
node deploy-commands.js && node index.js
```
O simplemente registrar los comandos localmente una vez ejecutando `node deploy-commands.js` y dejar que Railway ejecute `node index.js`.

> [!NOTE]
> **Persistencia de archivos de caché en la nube**: Por defecto, los contenedores de Railway tienen un sistema de archivos efímero (se borran cuando el bot se reinicia o se despliega una nueva versión). Esto es perfectamente aceptable para Stats Bot ya que la caché tiene un TTL corto de 1 hora, por lo que recrear la caché en los reinicios no genera problemas de rendimiento significativos.
