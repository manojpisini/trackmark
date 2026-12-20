"""Lightweight process and host resource indicators for the dashboard footer dock."""
import os
import shutil
import sys
import threading
import time

_START = time.time()
_CPU = {"t": None, "c": None}


def _memory_mb(pid=None):
    if sys.platform == "win32":
        try:
            import ctypes
            from ctypes import wintypes

            class PMC(ctypes.Structure):
                _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD),
                            ("PeakWorkingSetSize", ctypes.c_size_t), ("WorkingSetSize", ctypes.c_size_t),
                            ("QuotaPeakPagedPoolUsage", ctypes.c_size_t), ("QuotaPagedPoolUsage", ctypes.c_size_t),
                            ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t), ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                            ("PagefileUsage", ctypes.c_size_t), ("PeakPagefileUsage", ctypes.c_size_t)]
            pmc = PMC(); pmc.cb = ctypes.sizeof(PMC)
            h = ctypes.windll.kernel32.GetCurrentProcess()
            if ctypes.windll.psapi.GetProcessMemoryInfo(h, ctypes.byref(pmc), pmc.cb):
                return round(pmc.WorkingSetSize / 1048576, 1)
        except Exception:
            return None
        return None
    try:
        import resource
        rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        return round(rss / 1024, 1) if sys.platform != "darwin" else round(rss / 1048576, 1)
    except Exception:
        pass
    try:
        for line in open("/proc/self/status", encoding="utf-8", errors="replace"):
            if line.startswith("VmRSS:"):
                return round(int(line.split()[1]) / 1024, 1)
    except Exception:
        pass
    return None


def resources(root=None, state_bytes=None):
    """Return server process resources plus host/state indicators (all optional-safe)."""
    now = time.time(); cpu = time.process_time()
    if _CPU["t"] is None:
        cpu_pct = 0.0
    else:
        dt = now - _CPU["t"]
        cpu_pct = round(max(0.0, (cpu - _CPU["c"]) / dt * 100), 1) if dt > 0 else 0.0
    _CPU.update(t=now, c=cpu)
    out = {"ok": True, "pid": os.getpid(), "threads": threading.active_count(),
           "uptime_s": round(now - _START, 1), "cpu_pct": cpu_pct, "memory_mb": _memory_mb(),
           "python": ".".join(str(x) for x in sys.version_info[:3])}
    if root is not None:
        try:
            du = shutil.disk_usage(str(root)); out["disk_free_gb"] = round(du.free / 1073741824, 1)
        except OSError:
            pass
    if state_bytes is not None:
        out["state_bytes"] = int(state_bytes); out["state_tokens"] = int(round(state_bytes / 4))
    return out
