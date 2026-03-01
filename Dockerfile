FROM node:20-slim

RUN apt-get update && apt-get install -y \
    python3 python3-pip python3-venv \
    --no-install-recommends && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python deps first (better layer caching)
COPY agents/requirements.txt agents/requirements.txt
RUN pip3 install --no-cache-dir -r agents/requirements.txt --break-system-packages

# Install Node deps
COPY package.json package-lock.json ./
RUN npm ci

# Copy everything else
COPY . .

# Generate Prisma client and build Next.js
# DATABASE_URL is only needed at runtime; use a placeholder so prisma generate
# can validate the schema without a real DB connection during the image build.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate && npm run build

# Run migrations then start
CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]
