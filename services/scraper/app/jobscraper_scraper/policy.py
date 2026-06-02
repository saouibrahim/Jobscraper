from .models import SourcePolicy, SourceType


RESTRICTED_SOURCE_TYPES = {
    SourceType.LINKEDIN,
    SourceType.GLASSDOOR,
}


class SourcePolicyError(ValueError):
    pass


def validate_source_policy(source_type: SourceType, policy: SourcePolicy) -> None:
    if not policy.allowed:
        raise SourcePolicyError("Source policy does not allow automated collection.")

    if policy.requires_admin_ack and not policy.admin_acknowledged:
        raise SourcePolicyError("Source requires tenant admin acknowledgment before scraping.")

    if source_type in RESTRICTED_SOURCE_TYPES and policy.access_type == "public":
        raise SourcePolicyError(
            f"{source_type.value} is restricted by default. Use an official, partner, "
            "export, or customer-authorized access path."
        )
