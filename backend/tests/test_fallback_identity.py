import unittest

from services.database import mongo
from services.repositories import IdentityRepository


class TestFallbackIdentity(unittest.IsolatedAsyncioTestCase):
    async def test_default_user_fallback_when_database_is_missing(self):
        mongo.client = None
        mongo.database = None

        repository = IdentityRepository()
        user = await repository.get_user("TEST-001")

        self.assertIsNotNone(user)
        self.assertEqual(user.testId, "TEST-001")
        self.assertEqual(user.email, "requester.test@tempsens.com")

        roles = await repository.assigned_roles("requester.test@tempsens.com")
        self.assertEqual(roles, {"requester"})


if __name__ == "__main__":
    unittest.main()
