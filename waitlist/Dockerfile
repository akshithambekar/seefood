FROM node:20-slim

WORKDIR /app

COPY package.json ./
RUN npm install

COPY . .
RUN npm run build

# Explicitly bind to 0.0.0.0 so Railway's health-check can reach the server.
# Next.js 15 picks up HOSTNAME from the system env (which is the container ID
# on Railway), causing health checks to fail if left unset.
ENV HOSTNAME=0.0.0.0

CMD ["sh", "-c", "node_modules/.bin/next start -H 0.0.0.0 -p ${PORT:-3000}"]
