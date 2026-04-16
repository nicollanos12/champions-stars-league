# 🏆 Champions Stars League — Compañía Tabancozi

Tabla de resultados semanales de activaciones scouts con 4 patrullas: **Tigre, Tricahue, Koala y Panda**.  
La página se actualiza automáticamente mediante un bot de Discord.

---

## Sección A — Crear el Bot en Discord

1. Ve a **https://discord.com/developers/applications**
2. Haz clic en **New Application** → escribe el nombre `TabancoziBot` → **Create**
3. En el menú izquierdo, haz clic en **Bot**
4. Haz clic en **Reset Token** → confirma → **copia el token** (guárdalo, solo se muestra una vez)
5. Pega ese token en el archivo `.env`:
   ```
   DISCORD_TOKEN=pega_tu_token_aqui
   ```
6. En la misma página **Bot**, activa los tres switches:
   - ✅ **Presence Intent**
   - ✅ **Server Members Intent**
   - ✅ **Message Content Intent**
7. En el menú izquierdo, ve a **OAuth2 → URL Generator**
8. En **Scopes** marca: `bot`
9. En **Bot Permissions** marca:
   - Send Messages
   - Read Messages / View Channels
   - Embed Links
   - Read Message History
10. Copia la URL generada al final → ábrela en el navegador → selecciona tu servidor → **Autorizar**

---

## Sección B — Configurar GitHub Pages

1. Crea una cuenta en **https://github.com** si no tienes una
2. Crea un repositorio nuevo llamado `champions-stars-league` (público)
3. Sube todos los archivos del proyecto **excepto `.env`**
4. En el repositorio, ve a **Settings → Pages**
5. En **Source** selecciona: `Deploy from a branch` → rama `main` → carpeta `/root`
6. Haz clic en **Save**. En ~2 minutos tu página estará en:
   ```
   https://[tu-usuario].github.io/champions-stars-league
   ```

### Configurar el bot para hacer push automático

El bot necesita un **Personal Access Token** de GitHub para subir cambios:

1. En GitHub ve a **Settings → Developer Settings → Personal Access Tokens → Tokens (classic)**
2. **Generate new token** → marca el permiso `repo` → genera y copia el token
3. En la carpeta del proyecto, configura git con ese token:
   ```bash
   git remote set-url origin https://[TU_TOKEN]@github.com/[tu-usuario]/champions-stars-league.git
   git config user.email "tu@email.com"
   git config user.name "TabancoziBot"
   ```

---

## Sección C — Correr el Bot

### Opción 1 — En tu computador (requiere que esté encendido)

```bash
pip install discord.py python-dotenv
python bot.py
```

Verás en la consola: `✅ Bot conectado como TabancoziBot`

### Opción 2 — Render.com (24/7, gratis, recomendado)

1. Crea cuenta en **https://render.com**
2. **New → Web Service** → conecta tu repositorio de GitHub
3. Configura:
   - **Build Command:** `pip install discord.py python-dotenv`
   - **Start Command:** `python bot.py`
4. En **Environment Variables** agrega:
   | Variable | Valor |
   |---|---|
   | `DISCORD_TOKEN` | tu token de Discord |
   | `CANAL_ESCRITURA` | `puntos-scouts` |
   | `GIT_AUTO_PUSH` | `true` |
5. Haz clic en **Create Web Service**

> **Importante en Render:** como el bot necesita hacer `git push`, debes configurar la URL del remote con el token de GitHub directamente en el código o via variable de entorno. Agrega también la variable `GITHUB_REMOTE_URL` con el valor `https://[TOKEN]@github.com/[usuario]/champions-stars-league.git` y configura el remote al iniciar el bot.

---

## Sección D — Uso Semanal (cada sábado)

1. Termina la activación y anota los puntos de cada patrulla
2. Ve al canal **#puntos-scouts** en Discord
3. Escribe los 4 comandos (uno por patrulla):
   ```
   !puntos tigre 90 "Nombre de la prueba"
   !puntos tricahue 75 "Nombre de la prueba"
   !puntos koala 85 "Nombre de la prueba"
   !puntos panda 70 "Nombre de la prueba"
   ```
4. El bot confirmará cada registro con un embed colorido
5. En **~30 segundos** la página web se actualiza automáticamente
6. ¡Comparte el link con las patrullas! 🎉

### Comandos disponibles

| Comando | Descripción | Canal |
|---|---|---|
| `!puntos [patrulla] [pts] "[actividad]"` | Registra puntos de la semana | Solo #puntos-scouts |
| `!ranking` | Muestra el ranking completo | Cualquiera |
| `!semana [número]` | Resultados de una semana | Cualquiera |
| `!historial [patrulla]` | Historial de una patrulla | Cualquiera |
| `!ayuda` | Lista todos los comandos | Cualquiera |

---

## Sección E — Reemplazar Imágenes Placeholder

Las imágenes actuales son placeholders con la inicial de cada patrulla. Para reemplazarlas:

1. Prepara las fotos en formato cuadrado (mínimo 200×200px, JPG o PNG)
2. Renómbralas exactamente como:
   - `tigre.png`
   - `tricahue.png`
   - `koala.png`
   - `panda.png`
3. Reemplaza los archivos en la carpeta `img/`
4. Sube los cambios a GitHub:
   ```bash
   git add img/
   git commit -m "Fotos reales de las patrullas"
   git push
   ```

---

## Estructura del proyecto

```
champions-stars-league/
├── index.html          ← Página web principal
├── style.css           ← Estilos y animaciones
├── app.js              ← Lógica de la página
├── data.json           ← Datos (leído por la web y el bot)
├── bot.py              ← Bot de Discord
├── requirements.txt    ← Dependencias Python
├── .env                ← Token y config (NO subir a GitHub)
├── .gitignore
├── README.md
└── img/
    ├── tigre.png
    ├── tricahue.png
    ├── koala.png
    └── panda.png
```

---

## Estructura de data.json

```json
{
  "ultima_actualizacion": "2026-04-07T20:00:00",
  "patrullas": {
    "tigre": {
      "nombre": "Patrulla Tigre",
      "color": "#FF6B35",
      "semanas": [
        { "semana": 1, "fecha": "2026-04-05", "puntos": 85, "actividad": "Prueba de nudos" }
      ]
    }
  }
}
```

Cada semana tiene: número de semana, fecha del sábado, puntos obtenidos y nombre de la actividad.
