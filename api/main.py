"""API REST para histórico de leituras dos sensores do tanque.

Endpoints:
  GET /health           — sanity check (broker e DB)
  GET /history?variable=X&limit=N  — série temporal de uma variável (ordem cronológica)
  GET /latest           — última leitura de cada variável
"""
import os
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from psycopg_pool import ConnectionPool
from pydantic import BaseModel

PG_HOST = os.getenv("PG_HOST", "localhost")
PG_PORT = int(os.getenv("PG_PORT", "5433"))
PG_USER = os.getenv("PG_USER", "tanque")
PG_PASSWORD = os.getenv("PG_PASSWORD", "tanque123")
PG_DB = os.getenv("PG_DB", "tanque_db")

DSN = f"host={PG_HOST} port={PG_PORT} user={PG_USER} password={PG_PASSWORD} dbname={PG_DB}"

Variable = Literal["temperatura", "nivel", "pressao", "vazao"]

pool: ConnectionPool | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global pool
    pool = ConnectionPool(DSN, min_size=1, max_size=4, open=True)
    yield
    pool.close()


app = FastAPI(
    title="Tanque API",
    description="API REST para histórico de leituras dos sensores industriais do tanque",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS liberado pra o dashboard React (rodando em outra porta no dev)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class Reading(BaseModel):
    id: int
    variable: str
    value: float
    unit: str
    topic: str
    timestamp_sensor: datetime
    timestamp_received: datetime


def _row_to_reading(row) -> Reading:
    return Reading(
        id=row[0],
        variable=row[1],
        value=row[2],
        unit=row[3],
        topic=row[4],
        timestamp_sensor=row[5],
        timestamp_received=row[6],
    )


@app.get("/health")
def health():
    try:
        with pool.connection() as conn, conn.cursor() as cur:
            cur.execute("SELECT 1")
            cur.fetchone()
        return {"status": "ok", "database": "connected"}
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"DB indisponível: {e}")


@app.get("/history", response_model=list[Reading])
def history(
    variable: Variable = Query(..., description="Nome da variável"),
    limit: int = Query(100, ge=1, le=1000, description="Número máximo de pontos"),
):
    """Retorna a série em ordem cronológica ascendente (mais antiga primeiro)."""
    sql = """
        SELECT id, variable, value, unit, topic, timestamp_sensor, timestamp_received
        FROM readings
        WHERE variable = %s
        ORDER BY timestamp_received DESC
        LIMIT %s
    """
    with pool.connection() as conn, conn.cursor() as cur:
        cur.execute(sql, (variable, limit))
        rows = cur.fetchall()
    rows.reverse()
    return [_row_to_reading(r) for r in rows]


@app.get("/latest", response_model=list[Reading])
def latest():
    """Última leitura registrada de cada variável."""
    sql = """
        SELECT DISTINCT ON (variable)
               id, variable, value, unit, topic, timestamp_sensor, timestamp_received
        FROM readings
        ORDER BY variable, timestamp_received DESC
    """
    with pool.connection() as conn, conn.cursor() as cur:
        cur.execute(sql)
        rows = cur.fetchall()
    return [_row_to_reading(r) for r in rows]
