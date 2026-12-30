# Image cho API (web deploy riêng trên Vercel).
FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --omit=dev --workspace @livelearn/api --workspace @livelearn/shared
COPY packages/shared packages/shared
COPY apps/api apps/api
ENV NODE_ENV=production
USER node
EXPOSE 4000
CMD ["node_modules/.bin/tsx", "apps/api/src/server.ts"]
