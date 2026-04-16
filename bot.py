import discord
from discord.ext import commands
import json
import os
import subprocess
from datetime import date, timedelta
from dotenv import load_dotenv

load_dotenv()

TOKEN           = os.getenv("DISCORD_TOKEN")
CANAL_ESCRITURA = os.getenv("CANAL_ESCRITURA", "puntos-scouts").lower()
GIT_AUTO_PUSH   = os.getenv("GIT_AUTO_PUSH", "true").lower() == "true"
DATA_FILE       = os.path.join(os.path.dirname(__file__), "data.json")

PATRULLAS_VALIDAS = ["tigre", "tricahue", "koala", "panda"]

intents = discord.Intents.default()
intents.message_content = True
bot = commands.Bot(command_prefix="!", intents=intents, help_command=None)


# ─── Helpers ──────────────────────────────────────────────────────────────────

def load_data():
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        return json.load(f)

def save_data(data):
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def get_saturday():
    """Devuelve el sábado más reciente (o hoy si es sábado)."""
    today = date.today()
    days_since = (today.weekday() - 5) % 7
    return today - timedelta(days=days_since)

def next_semana_num(semanas):
    if not semanas:
        return 1
    return max(s["semana"] for s in semanas) + 1

def total_puntos(semanas):
    return sum(s.get("puntos", 0) for s in semanas)

def fmt_date(iso):
    try:
        y, m, d = iso.split("-")
        return f"{d}/{m}/{y}"
    except Exception:
        return iso

def canal_permitido(ctx):
    return ctx.channel.name.lower() == CANAL_ESCRITURA

def git_push(semana_num, patrulla, puntos):
    try:
        subprocess.run(["git", "add", "data.json"], cwd=os.path.dirname(__file__), check=True)
        msg = f"Semana {semana_num}: {patrulla.capitalize()} - {puntos} puntos"
        subprocess.run(["git", "commit", "-m", msg], cwd=os.path.dirname(__file__), check=True)
        subprocess.run(["git", "push", "origin", "main"], cwd=os.path.dirname(__file__), check=True)
        return True, None
    except subprocess.CalledProcessError as e:
        return False, str(e)


# ─── Eventos ──────────────────────────────────────────────────────────────────

@bot.event
async def on_ready():
    print(f"✅ Bot conectado como {bot.user} (ID: {bot.user.id})")

@bot.event
async def on_command_error(ctx, error):
    if isinstance(error, commands.MissingRequiredArgument):
        await ctx.send(f"⚠️ Faltan argumentos. Usa `!ayuda` para ver cómo usar este comando.")
    elif isinstance(error, commands.BadArgument):
        await ctx.send(f"⚠️ Argumento inválido. Usa `!ayuda` para ver cómo usar este comando.")
    else:
        await ctx.send(f"⚠️ Error: {error}")


# ─── Comandos ─────────────────────────────────────────────────────────────────

@bot.command(name="puntos")
async def cmd_puntos(ctx, patrulla: str, puntos: int, *, actividad: str):
    """Registra puntos de la semana actual. Solo en canal autorizado."""
    if not canal_permitido(ctx):
        embed = discord.Embed(
            title="⛔ Canal incorrecto",
            description=f"Este comando solo puede usarse en **#{CANAL_ESCRITURA}**.",
            color=0xFF4444
        )
        await ctx.send(embed=embed)
        return

    patrulla = patrulla.lower()
    if patrulla not in PATRULLAS_VALIDAS:
        await ctx.send(
            f"⚠️ Patrulla `{patrulla}` no reconocida. Válidas: {', '.join(PATRULLAS_VALIDAS)}"
        )
        return

    if puntos < 0 or puntos > 1000:
        await ctx.send("⚠️ Los puntos deben estar entre 0 y 1000.")
        return

    data     = load_data()
    semanas  = data["patrullas"][patrulla]["semanas"]
    saturday = get_saturday().isoformat()
    semana_actual = next(
        (s for s in semanas if s["fecha"] == saturday), None
    )

    if semana_actual:
        num_semana = semana_actual["semana"]
        semana_actual["puntos"]    = puntos
        semana_actual["actividad"] = actividad
        accion = "actualizado"
    else:
        num_semana = next_semana_num(semanas)
        semanas.append({
            "semana":    num_semana,
            "fecha":     saturday,
            "puntos":    puntos,
            "actividad": actividad
        })
        accion = "registrado"

    from datetime import datetime
    data["ultima_actualizacion"] = datetime.now().isoformat(timespec="seconds")
    save_data(data)

    nombre = data["patrullas"][patrulla]["nombre"]
    color_hex = int(data["patrullas"][patrulla]["color"].lstrip("#"), 16)

    embed = discord.Embed(
        title=f"✅ Puntos {accion}s",
        color=color_hex
    )
    embed.add_field(name="🏕️ Patrulla",  value=nombre,           inline=True)
    embed.add_field(name="⭐ Puntos",    value=str(puntos),       inline=True)
    embed.add_field(name="📅 Semana",    value=f"Semana {num_semana} ({fmt_date(saturday)})", inline=True)
    embed.add_field(name="🎯 Actividad", value=actividad,         inline=False)
    embed.set_footer(text="Los datos se actualizarán en la página web en ~30 segundos")

    await ctx.send(embed=embed)

    if GIT_AUTO_PUSH:
        ok, err = git_push(num_semana, patrulla, puntos)
        if not ok:
            await ctx.send(
                f"⚠️ Los datos se guardaron localmente, pero el push a GitHub falló:\n```{err}```"
            )


@bot.command(name="ranking")
async def cmd_ranking(ctx):
    """Muestra el ranking actual."""
    data = load_data()
    patrullas = data["patrullas"]

    sorted_p = sorted(
        patrullas.items(),
        key=lambda x: total_puntos(x[1]["semanas"]),
        reverse=True
    )

    medallas = ["🥇", "🥈", "🥉", "4°"]
    embed = discord.Embed(
        title="🏆 Champions Stars League",
        description="**Compañía Tabancozi — Ranking actual**",
        color=0xFFD700
    )

    for i, (key, p) in enumerate(sorted_p):
        total = total_puntos(p["semanas"])
        embed.add_field(
            name=f"{medallas[i]} {p['nombre']}",
            value=f"**{total} pts**",
            inline=True
        )

    embed.set_footer(text=f"Última actualización: {fmt_date(data['ultima_actualizacion'][:10])}")
    await ctx.send(embed=embed)


@bot.command(name="semana")
async def cmd_semana(ctx, num: int):
    """Muestra resultados de una semana específica."""
    data = load_data()
    embed = discord.Embed(
        title=f"📅 Semana {num}",
        description=f"Resultados de todas las patrullas — Semana {num}",
        color=0x4ECDC4
    )

    encontrado = False
    for key, p in data["patrullas"].items():
        entrada = next((s for s in p["semanas"] if s["semana"] == num), None)
        if entrada:
            encontrado = True
            embed.add_field(
                name=p["nombre"],
                value=f"**{entrada['puntos']} pts** — {entrada['actividad']}\n📅 {fmt_date(entrada['fecha'])}",
                inline=True
            )
        else:
            embed.add_field(
                name=p["nombre"],
                value="Sin datos para esta semana",
                inline=True
            )

    if not encontrado:
        embed.description = f"No hay datos registrados para la Semana {num}."

    await ctx.send(embed=embed)


@bot.command(name="historial")
async def cmd_historial(ctx, patrulla: str):
    """Muestra el historial completo de una patrulla."""
    patrulla = patrulla.lower()
    if patrulla not in PATRULLAS_VALIDAS:
        await ctx.send(
            f"⚠️ Patrulla `{patrulla}` no reconocida. Válidas: {', '.join(PATRULLAS_VALIDAS)}"
        )
        return

    data    = load_data()
    p       = data["patrullas"][patrulla]
    semanas = p["semanas"]
    color_hex = int(p["color"].lstrip("#"), 16)

    embed = discord.Embed(
        title=f"📖 Historial — {p['nombre']}",
        color=color_hex
    )

    if not semanas:
        embed.description = "Sin semanas registradas aún."
    else:
        total = total_puntos(semanas)
        lines = []
        for s in sorted(semanas, key=lambda x: x["semana"]):
            lines.append(f"**Sem. {s['semana']}** ({fmt_date(s['fecha'])}) — `{s['puntos']} pts` — {s['actividad']}")
        embed.description = "\n".join(lines)
        embed.set_footer(text=f"Total acumulado: {total} pts")

    await ctx.send(embed=embed)


@bot.command(name="ayuda")
async def cmd_ayuda(ctx):
    """Muestra todos los comandos disponibles."""
    embed = discord.Embed(
        title="📋 Comandos — Champions Stars League",
        description="Bot de la **Compañía Tabancozi**",
        color=0xFFD700
    )
    embed.add_field(
        name=f"!puntos [patrulla] [puntos] \"[actividad]\"",
        value=(
            "Registra los puntos de la semana actual.\n"
            f"Solo en **#{CANAL_ESCRITURA}**.\n"
            "Ejemplo: `!puntos tigre 85 \"Prueba de nudos\"`"
        ),
        inline=False
    )
    embed.add_field(
        name="!ranking",
        value="Muestra el ranking completo actualizado.",
        inline=False
    )
    embed.add_field(
        name="!semana [número]",
        value="Muestra los resultados de una semana específica.\nEjemplo: `!semana 3`",
        inline=False
    )
    embed.add_field(
        name="!historial [patrulla]",
        value="Muestra todas las semanas de una patrulla.\nEjemplo: `!historial koala`",
        inline=False
    )
    embed.add_field(
        name="Patrullas válidas",
        value="`tigre` · `tricahue` · `koala` · `panda`",
        inline=False
    )
    embed.set_footer(text="¡Que gane la mejor patrulla! 🌟")
    await ctx.send(embed=embed)


# ─── Inicio ───────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    if not TOKEN:
        print("❌ DISCORD_TOKEN no encontrado en .env")
    else:
        bot.run(TOKEN)
