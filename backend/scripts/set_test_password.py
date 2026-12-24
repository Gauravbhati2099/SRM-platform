import argparse
import asyncio
import getpass

from services.auth import hash_password
from services.database import mongo, mongo_lifespan


async def set_password(test_id: str, password: str) -> None:
    async with mongo_lifespan():
        result = await mongo.require_database()["users"].update_one(
            {"testId": test_id, "seeded": True},
            {"$set": {"passwordHash": hash_password(password)}},
        )
        if result.matched_count != 1:
            raise ValueError(f"Seeded test identity not found: {test_id}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Set a password for a seeded test identity.")
    parser.add_argument("test_id", help="The identity to provision, such as TEST-001.")
    args = parser.parse_args()

    password = getpass.getpass("New password (minimum 12 characters): ")
    if len(password) < 12:
        raise ValueError("Password must contain at least 12 characters.")
    confirmation = getpass.getpass("Confirm password: ")
    if password != confirmation:
        raise ValueError("Passwords do not match.")

    asyncio.run(set_password(args.test_id, password))
    print(f"Password set for {args.test_id}.")


if __name__ == "__main__":
    main()
