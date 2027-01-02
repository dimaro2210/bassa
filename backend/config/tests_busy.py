import asyncio
import os
from unittest.mock import patch

from django.test import SimpleTestCase

from .database import database_from_url
from .queue import Queue


class ConnectionTests(SimpleTestCase):
    def test_connections_are_shared_and_given_back(self):
        with patch.dict(os.environ, {"DB_POOL_SIZE": "7"}):
            db = database_from_url("postgresql://u:p%40ss@host.example:5433/main?sslmode=require", shared=True)
        self.assertEqual(db["CONN_MAX_AGE"], 0)
        self.assertEqual(db["OPTIONS"]["pool"]["max_size"], 7)
        self.assertEqual((db["OPTIONS"]["sslmode"], db["PASSWORD"], db["PORT"]), ("require", "p@ss", "5433"))
        self.assertNotIn("pool", database_from_url("postgresql://u:p@h/main")["OPTIONS"])


class QueueTests(SimpleTestCase):
    async def ask(self, queue, method="GET", path="/", send=None):
        async def nothing(_message=None):
            return None

        await queue({"type": "http", "method": method, "path": path}, nothing, send or nothing)

    async def test_only_a_few_at_a_time_and_everyone_is_served(self):
        busy, most, served = 0, 0, 0

        async def app(scope, receive, send):
            nonlocal busy, most, served
            busy += 1
            most = max(most, busy)
            await asyncio.sleep(0.005)
            busy -= 1
            await send({"type": "http.response.start"})
            served += 1

        queue = Queue(app, at_once=3)
        await asyncio.gather(*(self.ask(queue) for _ in range(20)))
        self.assertEqual((most, served), (3, 20))

    async def test_slow_phones_uploads_and_live_pages_hold_nobody_up(self):
        stuck = asyncio.Event()

        async def app(scope, receive, send):
            await send({"type": "http.response.start"})
            if scope["path"] != "/quick/":
                await stuck.wait()

        queue = Queue(app, at_once=1)
        waiting = [
            asyncio.create_task(self.ask(queue, method, path))
            for method, path in (("GET", "/big-photo/"), ("POST", "/upload/"), ("GET", "/api/realtime/stream/"))
        ]
        await asyncio.sleep(0)
        await asyncio.wait_for(self.ask(queue, path="/quick/"), 1)
        stuck.set()
        await asyncio.gather(*waiting)

    async def test_a_page_that_fails_gives_its_turn_back(self):
        async def app(scope, receive, send):
            raise ValueError

        queue = Queue(app, at_once=1)
        for _ in range(3):
            with self.assertRaises(ValueError):
                await asyncio.wait_for(self.ask(queue), 1)
