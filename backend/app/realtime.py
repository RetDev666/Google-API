import asyncio
import json
from typing import AsyncIterator
import redis.asyncio as aioredis

from .settings import settings


class RedisBroadcaster:
    _instance: "RedisBroadcaster | None" = None

    def __init__(self, url: str) -> None:
        self._url = url
        self._redis: aioredis.Redis | None = None
        self._pubsub: aioredis.client.PubSub | None = None
        self._channels = ["positions", "events"]

    @classmethod
    def instance(cls) -> "RedisBroadcaster":
        if cls._instance is None:
            cls._instance = RedisBroadcaster(settings.redis_url)
        return cls._instance

    async def connect(self) -> None:
        if self._redis is None:
            self._redis = aioredis.from_url(self._url, decode_responses=True)
            self._pubsub = self._redis.pubsub()
            await self._pubsub.subscribe(*self._channels)

    async def disconnect(self) -> None:
        if self._pubsub is not None:
            await self._pubsub.unsubscribe(*self._channels)
            await self._pubsub.close()
        if self._redis is not None:
            await self._redis.close()

    async def publish_json(self, message: dict) -> None:
        assert self._redis is not None
        await self._redis.publish("positions", json.dumps(message))

    async def iter_messages(self) -> AsyncIterator[str]:
        assert self._pubsub is not None
        while True:
            msg = await self._pubsub.get_message(ignore_subscribe_messages=True, timeout=5.0)
            if msg and msg.get("type") == "message":
                yield msg["data"]
            await asyncio.sleep(0)


