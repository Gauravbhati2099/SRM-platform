import asyncio
import json
import os
import unittest
from unittest.mock import AsyncMock, patch

os.environ.setdefault("APP_ENVIRONMENT", "development")
os.environ.setdefault("AUTH_TOKEN_SECRET", "test-token-secret-that-is-at-least-32-characters")
os.environ.setdefault("MONGODB_URL", "mongodb://localhost:27017/test")

from services.auth import (
    clear_login_failures,
    create_access_token,
    hash_password,
    login_is_throttled,
    record_login_failure,
    verify_access_token,
    verify_password,
)
from services import identity_service
from services.identity_service import app as identity_app
from services.models import UserDetails
from services.request_service import app as request_app
from start import create_application


def build_user(test_id: str = "TEST-001", permissions: list[str] | None = None) -> UserDetails:
    return UserDetails(
        testId=test_id,
        email=f"{test_id.lower()}@example.test",
        displayName="Test User",
        department="Testing",
        roles=["requester"],
        permissions=permissions or ["request:create", "request:read_own"],
    )


async def call_asgi(
    app,
    path: str,
    headers: list[tuple[bytes, bytes]] | None = None,
    body: bytes = b"",
):
    messages = []
    received = False

    async def receive():
        nonlocal received
        if not received:
            received = True
            return {"type": "http.request", "body": body, "more_body": False}
        return {"type": "http.disconnect"}

    async def send(message):
        messages.append(message)

    scope = {
        "type": "http",
        "asgi": {"version": "3.0", "spec_version": "2.3"},
        "http_version": "1.1",
        "method": "GET" if not body else "POST",
        "scheme": "http",
        "path": path,
        "raw_path": path.encode(),
        "query_string": b"",
        "headers": headers or [],
        "client": ("127.0.0.1", 12345),
        "server": ("test", 80),
        "root_path": "",
    }
    await app(scope, receive, send)
    status = next(message["status"] for message in messages if message["type"] == "http.response.start")
    response_body = b"".join(
        message.get("body", b"")
        for message in messages
        if message["type"] == "http.response.body"
    )
    return status, json.loads(response_body)


class TestPasswordSessions(unittest.TestCase):
    def test_password_hash_is_salted_and_verified(self):
        password_hash = hash_password("a-long-test-password")
        self.assertNotEqual(password_hash, hash_password("a-long-test-password"))
        self.assertTrue(verify_password("a-long-test-password", password_hash))
        self.assertFalse(verify_password("wrong-password", password_hash))
        self.assertFalse(verify_password("anything", "invalid-hash"))

    def test_signed_session_rejects_tampering_and_expiration(self):
        user = build_user()
        token, expires_in = create_access_token(user, now=1000)
        self.assertEqual(verify_access_token(token, now=1000), user)

        header, payload, signature = token.split(".")
        tampered_token = f"{header}.{payload}.{('A' if signature[0] != 'A' else 'B')}{signature[1:]}"
        with self.assertRaises(ValueError):
            verify_access_token(tampered_token, now=1000)
        with self.assertRaises(ValueError):
            verify_access_token(token, now=1000 + expires_in)

    def test_login_throttle_expires_old_failures(self):
        key = "test-login-throttle"
        clear_login_failures(key)
        for attempt in range(8):
            record_login_failure(key, now=100 + attempt)
        self.assertTrue(login_is_throttled(key, now=110))
        self.assertFalse(login_is_throttled(key, now=100 + 8 + 900))

    def test_identity_endpoint_requires_and_accepts_signed_session(self):
        async def run():
            unauthenticated_status, _ = await call_asgi(identity_app, "/api/identity/me")
            token, _ = create_access_token(build_user())
            authenticated_status, user = await call_asgi(
                identity_app,
                "/api/identity/me",
                [(b"authorization", f"Bearer {token}".encode())],
            )
            return unauthenticated_status, authenticated_status, user

        unauthenticated_status, authenticated_status, user = asyncio.run(run())
        self.assertEqual(unauthenticated_status, 401)
        self.assertEqual(authenticated_status, 200)
        self.assertEqual(user["testId"], "TEST-001")

    def test_password_login_returns_a_signed_session(self):
        user = build_user()
        record = {**user.model_dump(), "passwordHash": hash_password("a-long-test-password"), "seeded": True}

        async def run():
            with patch.object(
                identity_service.identity_repository,
                "get_login_record",
                new=AsyncMock(return_value=record),
            ):
                return await call_asgi(
                    identity_app,
                    "/api/identity/login",
                    [(b"content-type", b"application/json")],
                    json.dumps({"username": user.testId, "password": "a-long-test-password"}).encode(),
                )

        status, response = asyncio.run(run())
        self.assertEqual(status, 200)
        self.assertEqual(response["user"]["testId"], user.testId)
        self.assertEqual(verify_access_token(response["accessToken"]), user)

    def test_requester_cannot_call_approver_action(self):
        payload = json.dumps({
            "actor": {
                "displayName": "Spoofed Approver",
                "email": "approver@example.test",
                "role": "approver",
            },
            "remarks": "Approve the request",
        }).encode()

        async def run():
            token, _ = create_access_token(build_user())
            return await call_asgi(
                request_app,
                "/api/requests/TS-123/approve",
                [
                    (b"authorization", f"Bearer {token}".encode()),
                    (b"content-type", b"application/json"),
                ],
                payload,
            )

        status, _ = asyncio.run(run())
        self.assertEqual(status, 403)

    def test_combined_service_protects_api_but_keeps_health_public(self):
        async def run():
            app = create_application()
            api_status, _ = await call_asgi(app, "/api/requests")
            health_status, health = await call_asgi(app, "/health")
            return api_status, health_status, health

        api_status, health_status, health = asyncio.run(run())
        self.assertEqual(api_status, 401)
        self.assertEqual(health_status, 200)
        self.assertEqual(health["status"], "ok")


if __name__ == "__main__":
    unittest.main()
