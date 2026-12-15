from sqlalchemy.ext.asyncio import create_async_engine
from sqlmodel.ext.asyncio.session import AsyncSession

from backend.config import get_settings

settings = get_settings()

engine = create_async_engine(settings.POSTGRES_URI, echo=True)

async def get_session():
    async with AsyncSession(engine) as session:
        yield session