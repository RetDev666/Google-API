from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from starlette.websockets import WebSocketState
from loguru import logger
import asyncio
import json
import os

from .settings import settings
from .routers import devices, ingestion
from .routers import history
from .routers import geofences
from .auth import router as auth_router
from .db import init_models
from .realtime import RedisBroadcaster


app = FastAPI(title=settings.app_name, version="0.1.0", openapi_url=f"{settings.api_prefix}/openapi.json")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.cors_origins == ["*"] else settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"]
    ,
    allow_headers=["*"]
)

app.include_router(devices.router, prefix=settings.api_prefix, tags=["devices"]) 
app.include_router(ingestion.router, prefix=settings.api_prefix, tags=["ingestion"]) 
app.include_router(auth_router, prefix=settings.api_prefix)
app.include_router(history.router, prefix=settings.api_prefix)
app.include_router(geofences.router, prefix=settings.api_prefix)


@app.on_event("startup")
async def on_startup() -> None:
    await init_models()
    await RedisBroadcaster.instance().connect()
    logger.info("Application started")


@app.on_event("shutdown")
async def on_shutdown() -> None:
    await RedisBroadcaster.instance().disconnect()
    logger.info("Application stopped")


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    broadcaster = RedisBroadcaster.instance()
    queue: asyncio.Queue[str] = asyncio.Queue()

    async def consumer() -> None:
        while True:
            try:
                data = await ws.receive_text()
                # Expect subscription message: {"type":"subscribe","filter":{...}}
                logger.debug(f"WS recv: {data}")
            except WebSocketDisconnect:
                break
            except Exception as exc:
                logger.exception(exc)
                break

    async def producer() -> None:
        try:
            async for message in broadcaster.iter_messages():
                if ws.application_state != WebSocketState.CONNECTED:
                    break
                await ws.send_text(message)
        except WebSocketDisconnect:
            pass
        except Exception as exc:
            logger.exception(exc)

    consumer_task = asyncio.create_task(consumer())
    producer_task = asyncio.create_task(producer())
    done, pending = await asyncio.wait({consumer_task, producer_task}, return_when=asyncio.FIRST_COMPLETED)
    for task in pending:
        task.cancel()
    await ws.close()


