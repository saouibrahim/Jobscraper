# JobScraper AI Service

Planned responsibilities:

- Resume parsing and entity extraction.
- Embedding creation for resumes and job descriptions.
- AI relevance scoring.
- Semantic search support.
- AI-generated cover letter drafts.
- Recommendations and explanation generation.

The AI service should run async jobs from the queue and persist model, prompt, score, and explanation metadata for auditability.

Run locally:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8020
```
