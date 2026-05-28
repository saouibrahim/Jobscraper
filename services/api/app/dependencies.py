from collections.abc import Generator

from app.repository import InMemoryRepository


repository = InMemoryRepository()


def get_repository() -> Generator[InMemoryRepository, None, None]:
    yield repository
