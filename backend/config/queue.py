"""
Lets a few pages be made at a time while the rest wait their turn.

Each one gets its own thread. Hundreds of threads at once only slow each other
down, so on a busy day everybody is served sooner this way.
"""
import asyncio

AT_ONCE = 12


class Queue:
    def __init__(self, app, at_once: int = AT_ONCE):
        self.app = app
        self.turns = asyncio.Semaphore(at_once)

    async def __call__(self, scope, receive, send):
        # Live pages mostly wait, and a slow upload must not hold up everyone else.
        if scope["type"] != "http" or scope["method"] not in ("GET", "HEAD") or scope["path"].endswith("/stream/"):
            return await self.app(scope, receive, send)

        await self.turns.acquire()
        waiting = True

        def done():
            nonlocal waiting
            if waiting:
                waiting = False
                self.turns.release()

        async def send_and_free(message):
            # The work is over once the answer starts. A slow phone may take long to fetch it.
            if message["type"] == "http.response.start":
                done()
            await send(message)

        try:
            await self.app(scope, receive, send_and_free)
        finally:
            done()
