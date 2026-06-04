from .models import NormalizedJobListing


def score_compatibility(
    job: NormalizedJobListing,
    *,
    skills: list[str] | None = None,
    target_titles: list[str] | None = None,
    locations: list[str] | None = None,
    remote_allowed: bool = True,
) -> dict:
    text = " ".join(
        [
            job.title,
            job.company or "",
            job.location or "",
            job.description or "",
        ]
    ).lower()
    job_keywords = _keywords(text)
    skill_hits = [skill for skill in skills or [] if _contains(text, job_keywords, skill)]
    title_hits = [title for title in target_titles or [] if _contains(text, job_keywords, title)]
    location_hits = [location for location in locations or [] if job.location and location.lower() in job.location.lower()]

    skill_score = len(skill_hits) / max(1, min(len(skills or []), 8))
    title_score = len(title_hits) / max(1, min(len(target_titles or []), 4))
    location_score = 1.0 if location_hits or (remote_allowed and "remote" in text) else 0.45
    score = round(max(15, min(98, (skill_score * 40) + (title_score * 25) + (location_score * 20) + 15)))

    return {
        "score": score,
        "matched_skills": skill_hits,
        "missing_skills": [skill for skill in skills or [] if skill not in skill_hits][:8],
        "explanation": [
            f"Matched {len(skill_hits)} skill(s).",
            "Location or remote preference matches." if location_score >= 1 else "Location match is uncertain.",
        ],
    }


def _contains(text: str, keywords: set[str], phrase: str) -> bool:
    normalized = " ".join(phrase.lower().replace("-", " ").split())
    if normalized in text:
        return True
    tokens = _keywords(normalized)
    return bool(tokens) and tokens.issubset(keywords)


def _keywords(text: str) -> set[str]:
    return {
        "".join(character for character in token if character.isalnum())
        for token in text.replace("/", " ").replace("-", " ").split()
        if len(token) >= 3
    }
