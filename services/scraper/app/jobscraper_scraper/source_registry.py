from .adapters import (
    AdzunaAdapter,
    ArbeitsagenturAdapter,
    AshbyAdapter,
    CareerjetAdapter,
    FakeDemoAdapter,
    FranceTravailAdapter,
    GenericCareerPageAdapter,
    GreenhouseAdapter,
    JobSourceAdapter,
    JoobleAdapter,
    LeverAdapter,
    ReedAdapter,
    SmartRecruitersAdapter,
    TeamtailorAdapter,
    USAJobsAdapter,
)


ADAPTERS: dict[str, type[JobSourceAdapter]] = {
    "greenhouse": GreenhouseAdapter,
    "lever": LeverAdapter,
    "ashby": AshbyAdapter,
    "smartrecruiters": SmartRecruitersAdapter,
    "teamtailor": TeamtailorAdapter,
    "france_travail": FranceTravailAdapter,
    "usajobs": USAJobsAdapter,
    "adzuna": AdzunaAdapter,
    "reed": ReedAdapter,
    "jooble": JoobleAdapter,
    "arbeitsagentur": ArbeitsagenturAdapter,
    "careerjet": CareerjetAdapter,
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
