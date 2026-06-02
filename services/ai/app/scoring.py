from datetime import datetime, timezone
import re

from .models import ResumeAnalyzeResponse
from .models import JobScoreRequest, JobScoreResponse


def score_job(request: JobScoreRequest) -> JobScoreResponse:
    resume_words = _words(request.resume_text)
    description_words = _words(request.job_description)
    title_words = _words(request.job_title)
    required = {skill.lower() for skill in request.required_skills}

    matching_skills = sorted(skill for skill in required if skill in resume_words)
    missing_skills = sorted(required - set(matching_skills))
    overlap = resume_words & (description_words | title_words)

    skill_component = len(matching_skills) / max(len(required), 1)
    overlap_component = min(len(overlap) / 30, 1)
    score = round((0.7 * skill_component) + (0.3 * overlap_component), 4)

    reasons = [
        f"Matched {len(matching_skills)} of {len(required)} required skills.",
        f"Found {len(overlap)} overlapping resume/job terms.",
    ]

    return JobScoreResponse(
        score=score,
        matching_skills=matching_skills,
        missing_skills=missing_skills,
        reasons=reasons,
    )


def _words(text: str) -> set[str]:
    return {word.strip(".,:;()[]{}<>/\\|").lower() for word in text.split() if word.strip()}


def analyze_resume_locally(text: str) -> ResumeAnalyzeResponse:
    lower_text = text.lower()
    words = _words(text)
    skill_vocabulary = [
        "python",
        "typescript",
        "javascript",
        "react",
        "next.js",
        "node.js",
        "fastapi",
        "django",
        "flask",
        "java",
        "kotlin",
        "go",
        "golang",
        "c++",
        "c#",
        "sql",
        "postgresql",
        "mysql",
        "redis",
        "docker",
        "kubernetes",
        "terraform",
        "aws",
        "gcp",
        "azure",
        "scraping",
        "web scraping",
        "automation",
        "analytics",
        "data analysis",
        "crm",
        "salesforce",
        "hubspot",
        "ai",
        "machine learning",
        "nlp",
        "celery",
        "rabbitmq",
        "opensearch",
        "elasticsearch",
        "git",
        "github",
        "ci/cd",
        "rest api",
        "graphql",
        "tailwind",
        "next.js",
        "pandas",
        "excel",
        "power bi",
        "tableau",
        "leadership",
        "project management",
        "figma",
        "seo",
        "paid search",
        "email marketing",
        "copywriting",
        "customer support",
        "account management",
    ]
    normalized_skills = sorted({skill for skill in skill_vocabulary if _contains_skill(skill, lower_text, words)})
    seniority = "senior" if {"senior", "lead", "principal", "architect"} & words else "mid"
    years_experience = _extract_years_experience(lower_text)
    target_titles = []
    if {"python", "fastapi", "postgresql", "docker", "django", "flask"} & words:
        target_titles.append("Backend Engineer")
    if {"react", "typescript", "javascript", "nextjs", "tailwind"} & words:
        target_titles.append("Frontend Engineer")
    if {"crm", "analytics", "salesforce", "hubspot", "tableau"} & words:
        target_titles.append("Revenue Operations Analyst")
    if {"scraping", "automation", "ai", "nlp"} & words:
        target_titles.append("Automation Engineer")
    if {"kubernetes", "terraform", "aws", "gcp", "azure"} & words:
        target_titles.append("Platform Engineer")

    summary_skills = ", ".join(normalized_skills[:8]) or "the extracted CV content"
    summary_roles = ", ".join(target_titles[:3]) or "roles matching the candidate background"
    scorecard = _resume_scorecard(text, normalized_skills, target_titles)
    overall_score = round(sum(item["score"] for item in scorecard) / max(len(scorecard), 1))
    suggestions = _resume_suggestions(text, normalized_skills, target_titles, scorecard)

    return ResumeAnalyzeResponse(
        summary=f"{seniority.title()} candidate profile shows evidence of {summary_skills}; best-fit searches should prioritize {summary_roles}.",
        overall_score=overall_score,
        scorecard=scorecard,
        suggestions=suggestions,
        skills=normalized_skills,
        seniority=seniority,
        years_experience=years_experience,
        target_titles=target_titles or ["Job search generalist"],
        strengths=[
            "Resume contains searchable skills and role signals.",
            "Profile can be matched against job descriptions using keyword and semantic scoring.",
        ],
        gaps=[
            "Add measurable achievements with numbers.",
            "Add exact target job titles to improve matching.",
        ],
        recommended_searches=[f"{title} remote" for title in (target_titles or ["job"])],
        provider="local",
        model=None,
        analyzed_at=datetime.now(timezone.utc),
    )


def _contains_skill(skill: str, lower_text: str, words: set[str]) -> bool:
    compact = skill.replace(".", "").replace("/", "").replace(" ", "")
    if not compact.isalnum():
        return skill in lower_text
    if " " in skill or "." in skill or "/" in skill:
        return skill in lower_text or compact in words
    return skill in words


def _extract_years_experience(lower_text: str) -> int | None:
    matches = re.findall(r"\b(\d{1,2})\+?\s*(?:years|yrs)\b", lower_text)
    values = [int(value) for value in matches if 0 < int(value) <= 60]
    return max(values) if values else None


def _resume_scorecard(text: str, skills: list[str], target_titles: list[str]) -> list[dict]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    bullet_count = sum(1 for line in lines if line.startswith(("-", "*", "+")) or line[:2].isdigit())
    metric_count = sum(1 for token in text.split() if any(character.isdigit() for character in token))
    word_count = len(text.split())
    section_count = sum(
        1
        for label in ["experience", "work", "projects", "education", "skills", "certifications", "summary"]
        if label in text.lower()
    )

    impact_score = min(100, 45 + metric_count * 8 + bullet_count * 2)
    ats_score = min(100, 45 + len(skills) * 5 + len(target_titles) * 5)
    clarity_score = 78 if 250 <= word_count <= 900 else 62 if word_count < 250 else 68
    structure_score = min(100, 55 + min(len(lines), 30))
    completeness_score = min(100, 45 + section_count * 8 + min(word_count // 80, 10) * 3)

    return [
        {
            "dimension": "Impact and metrics",
            "score": impact_score,
            "rationale": "Measures whether the CV uses quantified achievements instead of only responsibilities.",
        },
        {
            "dimension": "ATS keyword coverage",
            "score": ats_score,
            "rationale": f"Detected {len(skills)} searchable skills and {len(target_titles)} likely target role signals.",
        },
        {
            "dimension": "Clarity and length",
            "score": clarity_score,
            "rationale": f"CV contains about {word_count} words; concise, specific content usually performs better.",
        },
        {
            "dimension": "Structure and scannability",
            "score": structure_score,
            "rationale": "Rewards clear sections, bullet-style formatting, and enough distinct content blocks for screening.",
        },
        {
            "dimension": "Completeness",
            "score": completeness_score,
            "rationale": f"Detected {section_count} common CV section signal(s), which affects how easy the resume is to review.",
        },
    ]


def _resume_suggestions(
    text: str, skills: list[str], target_titles: list[str], scorecard: list[dict]
) -> list[dict]:
    suggestions = []
    if scorecard[0]["score"] < 75:
        suggestions.append(
            {
                "title": "Add measurable outcomes",
                "impact": "high",
                "why": "Recruiters and ATS ranking systems respond better to proof of scope, scale, and results.",
                "example_rewrite": "Improved scraping reliability by 32% by adding retries, validation, and observability.",
                "copy_prompt": "Rewrite my CV bullets to include measurable outcomes. Keep each bullet under 25 words and do not invent facts.",
            }
        )
    if len(skills) < 8:
        suggestions.append(
            {
                "title": "Increase relevant keyword coverage",
                "impact": "high",
                "why": "The CV has too few explicit tools, platforms, and role keywords for strong matching.",
                "example_rewrite": None,
                "copy_prompt": "Extract missing ATS keywords from my target roles and suggest honest ways to add them to my CV.",
            }
        )
    if not target_titles:
        suggestions.append(
            {
                "title": "Make target roles obvious",
                "impact": "medium",
                "why": "A recruiter should understand the desired role within the first few seconds.",
                "example_rewrite": "Backend Engineer focused on Python, APIs, automation, and data workflows.",
                "copy_prompt": "Write a concise CV headline for my target jobs using only evidence from my CV.",
            }
        )
    if len(text.split()) < 250:
        suggestions.append(
            {
                "title": "Add more role evidence",
                "impact": "medium",
                "why": "The CV is short, which can make it hard to prove experience and seniority.",
                "example_rewrite": None,
                "copy_prompt": "Suggest CV sections or bullet topics I should add based on my current experience.",
            }
        )
    return suggestions[:6]
