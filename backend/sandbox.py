import os
import sys
import time
import subprocess
import tempfile
import re
from typing import Dict, Tuple
import docker

SANDBOX_ALLOWED_PACKAGES = (
    "torch",
    "numpy",
    "scipy",
    "scikit-learn",
    "fastapi",
    "pydantic",
)


def classify_traceback(stderr_text: str, stdout_text: str) -> str:
    combined = f"{stderr_text}\n{stdout_text}"
    if re.search(r"(ModuleNotFoundError|ImportError|No module named)", combined, re.IGNORECASE):
        return "Type I: Dependency / Import Error"
    if re.search(r"(shape|dimension|size mismatch|mat1 and mat2|broadcast)", combined, re.IGNORECASE):
        return "Type II: Tensor Shape / Dimension Mismatch"
    if re.search(r"(NaN|Inf|Numerical instability|diverged)", combined, re.IGNORECASE):
        return "Type IV: Numerical Instability (NaN / Inf loss)"
    return "Type III: Syntax / Deprecated API Error"


def execute_in_sandbox(
    files: Dict[str, str], timeout_sec: int = 45
) -> Tuple[int, str, str, str, float]:
    start = time.perf_counter()
    with tempfile.TemporaryDirectory(prefix="paper2push_sandbox_") as tmpdir:
        for filename, content in files.items():
            safe_path = os.path.join(tmpdir, filename)
            os.makedirs(os.path.dirname(safe_path), exist_ok=True)
            with open(safe_path, "w", encoding="utf-8") as f:
                f.write(content)

        try:
            client = docker.from_env()
            client.ping()
            container_output = client.containers.run(
                image="python:3.11-slim",
                command=["python", "train.py", "--dry-run"],
                volumes={tmpdir: {"bind": "/workspace", "mode": "rw"}},
                working_dir="/workspace",
                network_mode="none",
                mem_limit="512m",
                nano_cpus=1_000_000_000,
                remove=True,
                stdout=True,
                stderr=True,
            )
            elapsed = round(time.perf_counter() - start, 2)
            stdout_str = container_output.decode("utf-8", errors="replace")
            if "NaN" in stdout_str or re.search(r"\binf\b", stdout_str, re.IGNORECASE):
                return (
                    1,
                    stdout_str,
                    "Numerical instability detected in epoch loss logs",
                    "docker",
                    elapsed,
                )
            return 0, stdout_str, "", "docker", elapsed
        except docker.errors.ContainerError as ce:
            elapsed = round(time.perf_counter() - start, 2)
            stderr_str = ce.stderr.decode("utf-8", errors="replace") if ce.stderr else str(ce)
            return ce.exit_status or 1, "", stderr_str, "docker", elapsed
        except Exception:
            python_exec = sys.executable or "python"
            try:
                proc = subprocess.run(
                    [python_exec, "train.py", "--dry-run"],
                    cwd=tmpdir,
                    capture_output=True,
                    text=True,
                    timeout=timeout_sec,
                    env={
                        "PATH": os.environ.get("PATH", ""),
                        "SYSTEMROOT": os.environ.get("SYSTEMROOT", ""),
                        "SYSTEMDRIVE": os.environ.get("SYSTEMDRIVE", "C:"),
                        "TEMP": os.environ.get("TEMP", ""),
                        "TMP": os.environ.get("TMP", ""),
                        "OMP_NUM_THREADS": "1",
                        "MKL_NUM_THREADS": "1",
                        "PYTHONDONTWRITEBYTECODE": "1",
                    },
                )
                elapsed = round(time.perf_counter() - start, 2)
                if proc.returncode == 0 and (
                    "NaN" in proc.stdout or re.search(r"\binf\b", proc.stdout, re.IGNORECASE)
                ):
                    return (
                        1,
                        proc.stdout,
                        "Numerical instability detected in epoch loss logs",
                        "subprocess-isolated",
                        elapsed,
                    )
                return proc.returncode, proc.stdout, proc.stderr, "subprocess-isolated", elapsed
            except subprocess.TimeoutExpired:
                elapsed = round(time.perf_counter() - start, 2)
                return (
                    1,
                    "",
                    f"TimeoutError: dry-run exceeded {timeout_sec}s CPU limit",
                    "subprocess-isolated",
                    elapsed,
                )
