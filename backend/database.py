"""Shared MongoDB connection. Import AFTER load_dotenv has run (server.py loads env first)."""
import os

from motor.motor_asyncio import AsyncIOMotorClient

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]
