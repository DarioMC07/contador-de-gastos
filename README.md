# Contabilidad · Control de Gastos

Aplicación web para registrar los gastos del día a día, acumular el total y compararlo contra un límite configurable. Cuando el gasto supera el límite, el saldo restante se muestra **en negativo**. También incluye modo **sin límite** (solo cuenta los gastos) e historial por mes.

## Stack

- **Frontend:** HTML + TypeScript (Vite, vanilla).
- **Backend:** Node.js + Express + TypeScript.
- **Base de datos:** libSQL/SQLite. Local/Docker usa archivo; en Vercel usa **Turso** (SQLite en la nube).
- **Docker:** imagen multi-stage + Compose con volumen para los datos.

## Levantar con Docker (local, datos en archivo)

```bash
docker compose up --build
```

Abrir: http://localhost:3000

Los datos quedan en `./data/contabilidad.db` (volumen montado), así que sobreviven a reinicios y reconstrucciones. Para cambiar la zona horaria edita `TZ` en `docker-compose.yml`.

## Desarrollo local

Requisitos: Node 20+.

```bash
# Terminal 1 - backend (puerto 3000)
cd backend
npm install
npm run dev

# Terminal 2 - frontend (puerto 5173, con proxy /api -> 3000)
cd frontend
npm install
npm run dev
```

Abrir: http://localhost:5173

## Desplegar en Vercel (datos persistentes con Turso)

En Vercel el sistema de archivos es efímero, por eso la base se guarda en **Turso** (libSQL en la nube). La app detecta Turso automáticamente si existen estas variables de entorno:

| Variable | Descripción |
|---|---|
| `TURSO_DATABASE_URL` | URL `libsql://...turso.io` de tu base |
| `TURSO_AUTH_TOKEN` | Token de acceso de Turso |

Pasos:

1. Crea una cuenta en https://turso.tech y una base:
   ```bash
   turso db create contabilidad
   turso db show contabilidad --url        # -> TURSO_DATABASE_URL
   turso db tokens create contabilidad     # -> TURSO_AUTH_TOKEN
   ```
2. Importa el repo en Vercel.
3. En **Settings → Environment Variables** agrega `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`.
4. Deploy. El frontend se sirve estático y `/api/*` corre como función serverless (`api/[...path].ts`). Las tablas se crean solas en el primer request.

Archivos de Vercel:

- `vercel.json`: build del frontend y configuración de la función.
- `api/[...path].ts`: entrada serverless que reutiliza el mismo backend Express.
- `package.json` (raíz): dependencias de la función serverless.

> Si trabajas sin Turso en local/Docker, no definas `TURSO_DATABASE_URL` y se usará el archivo SQLite.

## API

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/expenses?from&to` | Lista gastos (filtro de fechas opcional) |
| `POST` | `/api/expenses` | Agrega gasto `{amount, description, date}` |
| `DELETE` | `/api/expenses/:id` | Elimina gasto |
| `DELETE` | `/api/expenses/reset` | Pone el límite en 0 (no borra gastos ni historial) |
| `GET` | `/api/expenses/history/months` | Totales gastados por mes |
| `GET` | `/api/settings` | Lee el límite configurado |
| `PUT` | `/api/settings` | Guarda `{limitAmount, period, hasLimit}` |
| `GET` | `/api/summary?period=day\|month&date=YYYY-MM-DD` | Total, límite y saldo restante |

## Cómo funciona el límite

1. Desde el botón **Límite** defines monto y periodo (diario o mensual), o marcas **Sin límite**.
2. Con límite, el resumen calcula `restante = límite − gastado`; si `gastado > límite` se muestra en negativo y la barra en rojo.
3. Sin límite, solo se muestra el total gastado y la cantidad de gastos.
4. **Reiniciar** solo deja el número del límite en 0; no borra gastos ni historial.

## Estructura

```
backend/            API Express + libSQL (TypeScript)
frontend/           Interfaz Vite + TypeScript
api/[...path].ts    Entrada serverless para Vercel
vercel.json         Configuración de deploy en Vercel
package.json        Dependencias de la función serverless (raíz)
Dockerfile          Imagen multi-stage
docker-compose.yml  Servicio + volumen de datos
```
