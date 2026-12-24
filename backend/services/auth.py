import base64
import hashlib
import hmac
import json
import secrets
import time
from collections import defaultdict
from collections.abc import Callable
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from .models import UserDetails
from .settings import get_settings


PASSWORD_SCRYPT_N = 16384
PASSWORD_SCRYPT_R = 8
PASSWORD_SCRYPT_P = 1
PASSWORD_DERIVED_KEY_BYTES = 32
DEFAULT_TOKEN_TTL_SECONDS = 3600
LOGIN_ATTEMPT_WINDOW_SECONDS = 900
LOGIN_ATTEMPT_LIMIT = 8
_login_failures: dict[str, list[float]] = defaultdict(list)


class AuthConfigurationError(Exception):
    pass


def _encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")


def _decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived_key = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=PASSWORD_SCRYPT_N,
        r=PASSWORD_SCRYPT_R,
        p=PASSWORD_SCRYPT_P,
        dklen=PASSWORD_DERIVED_KEY_BYTES,
    )
    return f"scrypt${PASSWORD_SCRYPT_N}${_encode(salt)}${_encode(derived_key)}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algorithm, n_value, encoded_salt, encoded_key = stored_hash.split("$", 3)
        if algorithm != "scrypt" or int(n_value) != PASSWORD_SCRYPT_N:
            return False
        expected = _decode(encoded_key)
        actual = hashlib.scrypt(
            password.encode("utf-8"),
            salt=_decode(encoded_salt),
            n=PASSWORD_SCRYPT_N,
            r=PASSWORD_SCRYPT_R,
            p=PASSWORD_SCRYPT_P,
            dklen=len(expected),
        )
    except (ValueError, TypeError, UnicodeEncodeError):
        return False
    return hmac.compare_digest(actual, expected)


def login_is_throttled(key: str, now: float | None = None) -> bool:
    current_time = time.monotonic() if now is None else now
    attempts = [attempt for attempt in _login_failures.get(key, []) if current_time - attempt < LOGIN_ATTEMPT_WINDOW_SECONDS]
    if attempts:
        _login_failures[key] = attempts
    else:
        _login_failures.pop(key, None)
    return len(attempts) >= LOGIN_ATTEMPT_LIMIT


def record_login_failure(key: str, now: float | None = None) -> None:
    current_time = time.monotonic() if now is None else now
    _login_failures[key].append(current_time)
    if len(_login_failures) > 5000:
        expired_keys = [
            attempt_key for attempt_key, attempts in _login_failures.items()
            if not attempts or current_time - attempts[-1] >= LOGIN_ATTEMPT_WINDOW_SECONDS
        ]
        for attempt_key in expired_keys:
            _login_failures.pop(attempt_key, None)


def clear_login_failures(key: str) -> None:
    _login_failures.pop(key, None)


def get_token_secret() -> str:
    configured_secret = get_settings().auth_token_secret.strip()
    if len(configured_secret) < 32:
        raise AuthConfigurationError("AUTH_TOKEN_SECRET must be at least 32 characters.")
    return configured_secret


def create_access_token(user: UserDetails, now: int | None = None) -> tuple[str, int]:
    secret = get_token_secret()
    issued_at = int(time.time()) if now is None else now
    expires_in = get_settings().auth_token_ttl_seconds
    header = _encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _encode(json.dumps({
        "sub": user.testId,
        "iat": issued_at,
        "exp": issued_at + expires_in,
        "user": user.model_dump(),
    }, separators=(",", ":")).encode())
    unsigned_token = f"{header}.{payload}"
    signature = hmac.new(secret.encode("utf-8"), unsigned_token.encode("ascii"), hashlib.sha256).digest()
    return f"{unsigned_token}.{_encode(signature)}", expires_in


def verify_access_token(token: str, now: int | None = None) -> UserDetails:
    if not token or len(token) > 8192:
        raise ValueError("Invalid bearer token.")
    try:
        header_part, payload_part, signature_part = token.split(".")
        header = json.loads(_decode(header_part))
        payload: dict[str, Any] = json.loads(_decode(payload_part))
        signature = _decode(signature_part)
    except (ValueError, TypeError, json.JSONDecodeError, UnicodeDecodeError) as error:
        raise ValueError("Invalid bearer token.") from error

    if header != {"alg": "HS256", "typ": "JWT"}:
        raise ValueError("Invalid bearer token.")
    unsigned_token = f"{header_part}.{payload_part}"
    expected_signature = hmac.new(
        get_token_secret().encode("utf-8"),
        unsigned_token.encode("ascii"),
        hashlib.sha256,
    ).digest()
    if not hmac.compare_digest(signature, expected_signature):
        raise ValueError("Invalid bearer token.")

    current_time = int(time.time()) if now is None else now
    if not isinstance(payload, dict):
        raise ValueError("Invalid bearer token.")
    if not isinstance(payload.get("iat"), int) or payload["iat"] > current_time + 60:
        raise ValueError("Invalid bearer token.")
    if not isinstance(payload.get("exp"), int) or payload["exp"] <= current_time or payload["exp"] <= payload["iat"]:
        raise ValueError("Expired bearer token.")
    if not isinstance(payload.get("sub"), str) or not isinstance(payload.get("user"), dict):
        raise ValueError("Invalid bearer token.")

    user = UserDetails.model_validate(payload["user"])
    if user.testId != payload["sub"]:
        raise ValueError("Invalid bearer token.")
    return user


def install_auth_middleware(app: FastAPI, public_paths: set[str] | None = None) -> None:
    public = public_paths or set()

    @app.middleware("http")
    async def authenticate_api_request(request: Request, call_next: Callable):
        if request.method == "OPTIONS" or not request.url.path.startswith("/api/") or request.url.path in public:
            return await call_next(request)

        scheme, separator, token = request.headers.get("authorization", "").partition(" ")
        if not separator or scheme.lower() != "bearer":
            return JSONResponse({"detail": "Authentication required."}, status_code=401)

        try:
            request.state.current_user = verify_access_token(token.strip())
        except AuthConfigurationError:
            return JSONResponse({"detail": "Authentication is not configured."}, status_code=503)
        except ValueError:
            return JSONResponse({"detail": "Invalid or expired session."}, status_code=401)

        return await call_next(request)


def get_current_user(request: Request) -> UserDetails:
    user = getattr(request.state, "current_user", None)
    if user is None:
        raise HTTPException(status_code=401, detail="Authentication required.")
    return user


def require_permission(request: Request, *permissions: str) -> UserDetails:
    user = get_current_user(request)
    if not any(permission in user.permissions for permission in permissions):
        raise HTTPException(status_code=403, detail="You are not allowed to perform this action.")
    return user
