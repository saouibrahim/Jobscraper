import asyncio
from dataclasses import dataclass
from functools import lru_cache

import jwt
from fastapi import HTTPException, Request, status
from jwt.exceptions import PyJWKClientConnectionError

from app.config import settings


@dataclass(frozen=True)
class AuthIdentity:
    subject: str
    email: str
    name: str


def bearer_token(request: Request) -> str | None:
    header = request.headers.get("authorization")
    if not header:
        return None
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None
    return token


async def resolve_clerk_identity(token: str) -> AuthIdentity:
    if not settings.clerk_jwks_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Clerk JWKS URL is not configured.",
        )

    try:
        jwks_client = _jwks_client(settings.clerk_jwks_url)
        signing_key = await asyncio.to_thread(
            jwks_client.get_signing_key_from_jwt,
            token,
        )
        decode_options = {"verify_aud": bool(settings.clerk_audience)}
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            audience=settings.clerk_audience,
            issuer=settings.clerk_issuer,
            options=decode_options,
        )
    except PyJWKClientConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication provider is temporarily unavailable.",
        ) from exc
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    subject = str(claims.get("sub") or "").strip()
    email = _claim_text(claims, "email", "email_address", "primary_email_address")
    name = _claim_text(claims, "name", "full_name") or "JobScraper user"

    if not subject:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication token is missing a subject.")

    if not email:
        email = f"{subject}@clerk.local"

    return AuthIdentity(subject=subject, email=email, name=name)


@lru_cache(maxsize=4)
def _jwks_client(jwks_url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(
        jwks_url,
        cache_keys=True,
        max_cached_keys=16,
        cache_jwk_set=True,
        lifespan=300,
        timeout=5,
    )


def _claim_text(claims: dict, *keys: str) -> str | None:
    for key in keys:
        value = claims.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    first_name = claims.get("first_name")
    last_name = claims.get("last_name")
    if isinstance(first_name, str) or isinstance(last_name, str):
        name = " ".join(part.strip() for part in [first_name or "", last_name or ""] if part and part.strip())
        return name or None
    return None
