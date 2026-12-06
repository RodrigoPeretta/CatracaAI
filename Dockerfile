FROM node:22-alpine AS base
WORKDIR /app
ENV NODE_NO_WARNINGS=1
COPY package.json package-lock.json ./

FROM base AS gates
RUN npm ci
COPY . .
CMD ["npm", "run", "gates"]

FROM base AS app
RUN npm ci --omit=dev
COPY migrations ./migrations
COPY src ./src
USER node
CMD ["node", "src/server.ts"]
