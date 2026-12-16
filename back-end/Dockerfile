FROM node:24-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund \
    && mkdir -p /app/.cache \
    && chown node:node /app/.cache
COPY --chown=node:node src ./src
USER node
EXPOSE 3001
CMD ["node", "src/server.js"]
