from __future__ import annotations

from pathlib import Path
from uuid import uuid4

from app.config import settings


class ResumeStorageError(Exception):
    pass


def resume_storage_configured() -> bool:
    return all(
        [
            settings.s3_endpoint_url,
            settings.s3_access_key_id,
            settings.s3_secret_access_key,
            settings.s3_bucket,
        ]
    )


def store_resume_file(
    *,
    tenant_id: str,
    user_id: str,
    file_name: str,
    content_type: str,
    content: bytes,
) -> str | None:
    if not resume_storage_configured():
        return None

    suffix = Path(file_name).suffix.lower()
    object_key = f"resumes/{tenant_id}/{user_id}/{uuid4().hex}{suffix}"

    try:
        import boto3
        from botocore.config import Config

        client = boto3.client(
            "s3",
            endpoint_url=settings.s3_endpoint_url,
            aws_access_key_id=settings.s3_access_key_id,
            aws_secret_access_key=settings.s3_secret_access_key,
            region_name=settings.s3_region,
            config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
        )
        client.put_object(
            Bucket=settings.s3_bucket,
            Key=object_key,
            Body=content,
            ContentType=content_type or "application/octet-stream",
        )
    except Exception as exc:
        raise ResumeStorageError("Could not store this CV file. Please try again.") from exc

    return object_key
