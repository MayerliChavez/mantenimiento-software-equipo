# EPN Event Manager

API en NestJS + SQLite que centraliza los eventos (CREATE, UPDATE, DELETE,
QUERY) que generan otras aplicaciones, por ejemplo un CRUD de libros.

## Requisitos e instalación

- Node.js 22 LTS (ver `.node-version`) y npm.

```bash
npm ci
npm run start:dev   # desarrollo, http://localhost:3000
```

La base SQLite se crea sola en `db/events.sqlite` (también la carpeta).

### Variables de entorno (opcionales)

| Variable      | Por defecto        | Uso                                                                   |
| ------------- | ------------------ | --------------------------------------------------------------------- |
| `PORT`        | `3000`             | Puerto de la API.                                                     |
| `DB_PATH`     | `db/events.sqlite` | Archivo SQLite. `:memory:` usa una base temporal.                     |
| `CORS_ORIGIN` | _(desactivado)_    | Orígenes permitidos, separados por coma. Ej.: `http://localhost:5173` |

## Endpoints

| Método | Ruta                     | Descripción                                        |
| ------ | ------------------------ | -------------------------------------------------- |
| POST   | `/events`                | Registra un evento. Responde `201 { "ok": true }`. |
| GET    | `/events`                | Lista todos los eventos ordenados por fecha (UTC). |
| GET    | `/events/source/:source` | Eventos de una aplicación (máx. 150 caracteres).   |
| GET    | `/events/entity/:entity` | Eventos de una entidad (máx. 100 caracteres).      |
| GET    | `/stats`                 | Conteo por acción y total.                         |
| GET    | `/health`                | `200` si la base responde, `503` si no.            |

### Cuerpo de `POST /events`

| Campo         | Tipo   | Reglas                                                      |
| ------------- | ------ | ----------------------------------------------------------- |
| `source`      | string | Obligatorio, máx. 150. Quién envía (ej. `crud-libros`).     |
| `entity`      | string | Obligatorio, máx. 100. Sobre qué (ej. `libro`).             |
| `action`      | string | `CREATE`, `UPDATE`, `DELETE` o `QUERY` (acepta minúsculas). |
| `title`       | string | Obligatorio, máx. 200.                                      |
| `description` | string | Obligatorio, máx. 500.                                      |
| `payload`     | objeto | Opcional, JSON de máx. 10 KB (ej. los datos del libro).     |
| `query_term`  | string | Opcional, máx. 200. Solo en eventos `QUERY`.                |

Los campos no listados se rechazan con `400`. Las fechas se guardan en UTC
(ISO 8601, terminan en `Z`); conviértelas a hora local al mostrarlas.

### Ejemplo desde un CRUD de libros

```js
await fetch('http://localhost:3000/events', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    source: 'crud-libros',
    entity: 'libro',
    action: 'CREATE', // UPDATE, DELETE o QUERY según la operación
    title: 'Libro creado',
    description: 'Se creó "Cien años de soledad"',
    payload: { id: 1, titulo: 'Cien años de soledad', autor: 'García Márquez' },
  }),
});
```

Para una búsqueda: `action: 'QUERY'` y `query_term: 'soledad'`.

## Pruebas

```bash
npm run test       # unitarias
npm run test:e2e   # e2e (usan SQLite en memoria, no tocan db/events.sqlite)
```

## Mantenimientos aplicados

| Tipo       | Cambios                                                                                                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------- |
| Correctivo | `DELETE` se persiste y guarda `description`; acción inválida responde `400`.                                          |
| Adaptativo | Fechas en UTC (ISO 8601); `DB_PATH` y `CORS_ORIGIN` configurables; sin `baseUrl` obsoleto en TS 6.                    |
| Perfectivo | Listados en una sola consulta ordenada (también por `source`/`entity`); `/stats` incluye `QUERY`.                     |
| Preventivo | Validación de cuerpo y parámetros, `query_term` soportado, `/health` verifica la base, manejo de errores y tests e2e. |
