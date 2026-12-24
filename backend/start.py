import os
import shutil
import subprocess
import sys
import venv
from pathlib import Path


BACKEND_DIR = Path(__file__).resolve().parent
VENV_DIR = BACKEND_DIR / ".venv"
REQUIREMENTS_FILE = BACKEND_DIR / "requirements.txt"
ENV_EXAMPLE = BACKEND_DIR / ".env.example"
ENV_FILE = BACKEND_DIR / ".env"


def get_venv_python() -> Path:
    if os.name == "nt":
        return VENV_DIR / "Scripts" / "python.exe"
    return VENV_DIR / "bin" / "python"


def bootstrap_venv() -> bool:
    if sys.prefix != sys.base_prefix:
        return False

    python = get_venv_python()
    if not python.exists():
        print("Creating backend virtual environment...")
        venv.EnvBuilder(with_pip=True).create(VENV_DIR)

    subprocess.run([str(python), str(Path(__file__).resolve())], cwd=BACKEND_DIR, check=True)
    return True


def prepare_environment_file() -> None:
    if ENV_FILE.exists():
        return
    if not ENV_EXAMPLE.exists():
        raise FileNotFoundError(f"Backend environment template not found: {ENV_EXAMPLE}")

    shutil.copyfile(ENV_EXAMPLE, ENV_FILE)
    print("Created backend/.env from .env.example; set MONGODB_URL before using persistent storage.")


def install_requirements() -> None:
    subprocess.run(
        [sys.executable, "-m", "pip", "install", "-r", str(REQUIREMENTS_FILE)],
        cwd=BACKEND_DIR,
        check=True,
    )


def create_application():
    from collections.abc import AsyncIterator
    from contextlib import asynccontextmanager
    from typing import Any

    from fastapi import FastAPI

    from services.database import mongo_lifespan
    from services.identity_service import app as identity_app
    from services.request_service import app as request_app

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        async with mongo_lifespan():
            yield

    lifespan_app = FastAPI(lifespan=lifespan)

    class CombinedService:
        async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
            if scope["type"] == "lifespan":
                await lifespan_app(scope, receive, send)
                return

            path = scope.get("path", "")
            service = identity_app if path == "/api/identity" or path.startswith("/api/identity/") else request_app
            await service(scope, receive, send)

    return CombinedService()


def run_service() -> None:
    prepare_environment_file()
    install_requirements()

    import uvicorn

    uvicorn.run(
        create_application(),
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "8000")),
    )


if __name__ == "__main__":
    if not bootstrap_venv():
        run_service()
