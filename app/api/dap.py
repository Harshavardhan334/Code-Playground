# app/api/dap.py
import asyncio, json, re
from typing import Dict, Any

HEADER_RE = re.compile(rb"Content-Length:\s*(\d+)", re.IGNORECASE)

class DAPClient:
    def __init__(self, proc: asyncio.subprocess.Process):
        self.proc = proc
        self.seq = 1
        self.pending = {}  # seq -> Future
        self.event_queue = asyncio.Queue()
        self._reader_task = asyncio.create_task(self._reader_loop())

    async def _reader_loop(self):
        reader = self.proc.stdout
        while True:
            # read headers
            headers = b""
            while True:
                line = await reader.readline()
                if not line:
                    # process closed
                    await self.event_queue.put({"type":"terminated"})
                    return
                headers += line
                if line.strip() == b"":
                    break
            m = HEADER_RE.search(headers)
            if not m:
                continue
            length = int(m.group(1))
            body = await reader.readexactly(length)
            msg = json.loads(body.decode("utf-8", errors="ignore"))
            mtype = msg.get("type")
            if mtype == "response":
                req_seq = msg.get("request_seq")
                fut = self.pending.pop(req_seq, None)
                if fut:
                    fut.set_result(msg)
            elif mtype == "event":
                await self.event_queue.put(msg)
            else:
                # ignore requests from adapter for MVP
                pass

    async def send_request(self, command: str, arguments: Dict = None, timeout: float = 20.0) -> Dict[str, Any]:
        seq = self.seq; self.seq += 1
        req = {"seq": seq, "type": "request", "command": command}
        if arguments is not None:
            req["arguments"] = arguments
        payload = json.dumps(req)
        header = f"Content-Length: {len(payload.encode('utf-8'))}\r\n\r\n"
        self.proc.stdin.write(header.encode("utf-8") + payload.encode("utf-8"))
        await self.proc.stdin.drain()
        loop = asyncio.get_running_loop()
        fut = loop.create_future()
        self.pending[seq] = fut
        try:
            res = await asyncio.wait_for(fut, timeout=timeout)
            return res
        except asyncio.TimeoutError:
            self.pending.pop(seq, None)
            raise

    async def get_event(self):
        return await self.event_queue.get()

    async def close(self):
        try:
            self._reader_task.cancel()
        except Exception:
            pass
        try:
            if self.proc and self.proc.returncode is None:
                self.proc.kill()
                await self.proc.wait()
        except Exception:
            pass
