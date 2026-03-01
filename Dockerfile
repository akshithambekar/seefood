FROM node:20-slim

RUN apt-get update && apt-get install -y \
    python3 python3-pip python3-venv \
    --no-install-recommends && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python deps first (better layer caching)
COPY agents/requirements.txt agents/requirements.txt
RUN pip3 install --no-cache-dir -r agents/requirements.txt --break-system-packages && \
    python3 -m playwright install chromium --with-deps

# IS_WORKER=true skips all Node.js build steps (worker only needs Python)
ARG IS_WORKER=false

# Clerk publishable key must be inlined at Next.js build time.
# NEXT_PUBLIC_* keys are public by design; the default keeps builds working
# even when Railway hasn't wired the var as a build-arg yet.
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_cHJlY2lvdXMtc2hpbmVyLTk3LmNsZXJrLmFjY291bnRzLmRldiQ
ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY

# Install Node deps (web service only)
COPY package.json package-lock.json ./
RUN if [ "$IS_WORKER" != "true" ]; then npm ci; fi

# Copy source
COPY . .

# Generate Prisma client and build Next.js (web service only)
# DATABASE_URL placeholder lets prisma generate run without a real DB at build time.
RUN if [ "$IS_WORKER" != "true" ]; then \
    DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate && npm run build; \
  fi

# Bind to 0.0.0.0 so Railway's health-check can reach the server.
# Next.js picks up HOSTNAME from the container env (= container ID on Railway)
# and binds only to that address, making health checks fail if left unset.
ENV HOSTNAME=0.0.0.0

# Web: run migrations then start Next.js
# Worker: run the Python polling worker
CMD ["sh", "-c", "if [ \"$IS_WORKER\" = 'true' ]; then python3 agents/worker.py; else npx prisma migrate deploy && node_modules/.bin/next start -H 0.0.0.0 -p ${PORT:-3000}; fi"]
