# Single-container local Reel Studio runtime (Node + Python + FFmpeg + Chromium + Kokoro fp16)
FROM node:20-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    PORT=4173 \
    PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-venv python3-pip ffmpeg curl ca-certificates bash \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY setup.sh README.md AGENTS.md CLAUDE.md ./
COPY studio/requirements.txt studio/package.json ./studio/
RUN chmod +x setup.sh && ./setup.sh \
    && studio/.venv/bin/python -m playwright install-deps chromium \
    && rm -rf /var/lib/apt/lists/*

COPY . .

EXPOSE 4173
WORKDIR /app/studio
CMD ["npm", "start"]
