#!/usr/bin/env python3
"""Measure the built installer on a pseudo-terminal, and fail over the limits.

    python3 installer/measure.py [program]

Without a program, it builds the release form of the one in this directory.
Linux only. Nothing outside a temporary directory is written.
"""
import os
import pty
import select
import shutil
import signal
import statistics
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
MAX_SIZE = 8_000_000  # bytes
MAX_START = 0.150  # seconds to the first frame
MAX_FPS = 30
# A window of N seconds can hold one frame more than 30 N, since it has a frame
# at both ends, and frames are told apart by the gaps between reads, so a late
# read can split one in two. 31 allows for that counting, not for faster drawing.
FPS_COUNTED = MAX_FPS + 1
RUNS = 5  # the CPU and redraw figures are medians, so a busy moment does not fail them
MAX_CPU = 5.0  # percent of one core during the progress animation


class Screen:
    """The program running on an 80x24 pseudo-terminal, with an isolated home."""

    def __init__(self, program, root):
        home, tools = os.path.join(root, "home"), os.path.join(root, "bin")
        os.makedirs(home)
        os.makedirs(tools)
        for name in ("sh", "mkdir", "rmdir", "chmod", "cat", "sleep"):
            os.symlink(shutil.which(name), os.path.join(tools, name))
        with open(os.path.join(tools, "claude"), "w") as f:
            f.write("#!/bin/sh\n")
        os.chmod(f.name, 0o700)
        # The stand-in script hangs, so the progress screen stays up.
        open(os.path.join(home, "hang"), "w").close()
        env = {"HOME": home, "PATH": tools, "TERM": "xterm-256color", "COLORTERM": "truecolor"}
        scripts = os.path.join(HERE, "testdata", "scripts")

        self.out = b""
        self.started = time.monotonic()
        self.pid, self.fd = pty.fork()
        if self.pid == 0:
            os.environ.clear()
            import fcntl, struct, termios
            fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", 24, 80, 0, 0))
            os.execve(program, [program, "--scripts", scripts], env)

    def read(self, seconds, until=None):
        """Read for a time, or until the text appears. Returns (time, bytes) pairs."""
        chunks = []
        end = time.monotonic() + seconds
        while (left := end - time.monotonic()) > 0:
            if not select.select([self.fd], [], [], left)[0]:
                break
            try:
                data = os.read(self.fd, 65536)
            except OSError:
                break
            chunks.append((time.monotonic(), data))
            self.out += data
            if until and until in self.out:
                return chunks
        if until:
            raise SystemExit(f"measure: never showed {until!r}")
        return chunks

    def cpu(self):
        with open(f"/proc/{self.pid}/stat") as f:
            fields = f.read().rsplit(")", 1)[1].split()
        return (int(fields[11]) + int(fields[12])) / os.sysconf("SC_CLK_TCK")

    def close(self):
        os.kill(self.pid, signal.SIGTERM)
        self.read(5)
        os.waitpid(self.pid, 0)
        os.close(self.fd)


def frames(chunks):
    """Writes less than 10 ms apart belong to one frame."""
    n, last = 0, 0.0
    for at, _ in chunks:
        if at - last > 0.010:
            n += 1
        last = at
    return n


def run(program, root):
    """One run to the progress screen: opening redraws per second, bytes and CPU
    on the still screen, then redraws per second and CPU during progress."""
    s = Screen(program, root)
    opening = s.read(1.6)
    opening_fps = frames(opening) / max(opening[-1][0] - opening[0][0], 0.001)
    before = s.cpu()
    idle = s.read(2)
    idle_cpu = (s.cpu() - before) / 2 * 100
    for text in (b"Clients", b"Nothing is downloaded", None):
        os.write(s.fd, b"\r")
        if text:
            s.read(3, until=b"space" if text == b"Clients" else text)
            s.read(0.4)
    s.read(1.5)
    before, began = s.cpu(), time.monotonic()
    running = s.read(5)
    took = time.monotonic() - began
    cpu = (s.cpu() - before) / took * 100
    fps = frames(running) / took
    s.close()
    return opening_fps, sum(len(d) for _, d in idle), idle_cpu, fps, cpu


def main():
    with tempfile.TemporaryDirectory(prefix="hyperai-measure-") as tmp:
        if len(sys.argv) > 1:
            program = os.path.abspath(sys.argv[1])
        else:
            program = os.path.join(tmp, "hyperai")
            subprocess.run(["go", "build", "-tags", "nethttpomithttp2", "-trimpath", "-ldflags", "-s -w", "-o", program, "."],
                           cwd=HERE, env={**os.environ, "CGO_ENABLED": "0"}, check=True)

        starts = []
        for i in range(7):
            s = Screen(program, os.path.join(tmp, f"start{i}"))
            s.read(3, until="─".encode())  # the first lines of the opening
            starts.append(time.monotonic() - s.started)
            s.close()

        runs = [run(program, os.path.join(tmp, f"run{i}")) for i in range(RUNS)]
        opening_fps, idle_bytes, idle_cpu, fps, cpu = (statistics.median(v) for v in zip(*runs))

        results = [
            ("size", os.path.getsize(program), MAX_SIZE, "bytes"),
            ("first frame", statistics.median(starts) * 1000, MAX_START * 1000, "ms (median of 7)"),
            ("opening redraws", opening_fps, FPS_COUNTED, "per second"),
            ("progress redraws", fps, FPS_COUNTED, "per second"),
            ("progress CPU", cpu, MAX_CPU, "% of one core"),
            ("still screen output", idle_bytes, 0, "bytes in 2 s"),
            ("still screen CPU", idle_cpu, 1.0, "% of one core"),
        ]
        failed = False
        for name, value, limit, unit in results:
            over = value > limit
            failed |= over
            print(f"{'FAIL' if over else 'ok  '} {name:20} {value:12.1f}  limit {limit:g} {unit}")
        if fps < 5:
            failed = True
            print("FAIL the progress screen did not animate, so its CPU use means nothing")
        sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
