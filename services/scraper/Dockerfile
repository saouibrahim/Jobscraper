# syntax=docker/dockerfile:1

FROM python:3.12-slim AS runtime

ARG SCRAPLING_EXTRAS=fetchers
ARG INSTALL_PLAYWRIGHT_BROWSERS=false

ENV PIP_NO_CACHE_DIR=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN addgroup --system app && adduser --system --ingroup app app

COPY services/scraper/requirements.txt /tmp/requirements.txt
COPY scrapling /opt/scrapling

RUN pip install --upgrade pip \
    && pip install -r /tmp/requirements.txt \
    && if [ -n "$SCRAPLING_EXTRAS" ]; then pip install "/opt/scrapling[$SCRAPLING_EXTRAS]"; else pip install /opt/scrapling; fi \
    && if [ "$INSTALL_PLAYWRIGHT_BROWSERS" = "true" ]; then python -m playwright install --with-deps chromium; fi

COPY services/scraper/app ./app
RUN python -m compileall -q app

USER app
EXPOSE 8010

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8010/healthz', timeout=2).read()"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8010"]
