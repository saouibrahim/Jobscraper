from .adapters import (
    AshbyAdapter,
    FakeDemoAdapter,
    GenericCareerPageAdapter,
    GreenhouseAdapter,
    JobSourceAdapter,
    LeverAdapter,
    SmartRecruitersAdapter,
    TeamtailorAdapter,
)


ADAPTERS: dict[str, type[JobSourceAdapter]] = {
    "greenhouse": GreenhouseAdapter,
    "lever": LeverAdapter,
    "ashby": AshbyAdapter,
    "smartrecruiters": SmartRecruitersAdapter,
    "teamtailor": TeamtailorAdapter,
    "generic_career_page": GenericCareerPageAdapter,
    "fake_demo": FakeDemoAdapter,
}


def adapter_for(source_id: str) -> JobSourceAdapter:
    adapter_cls = ADAPTERS.get(source_id)
    if adapter_cls is None:
        raise KeyError(f"Adapter '{source_id}' is not registered")
    return adapter_cls()


def registered_adapter_ids(include_test: bool = False) -> list[str]:
    ids = sorted(ADAPTERS)
    if include_test:
        return ids
    return [adapter_id for adapter_id in ids if adapter_id != "fake_demo"]
