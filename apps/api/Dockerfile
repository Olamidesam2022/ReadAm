# ReadAm API. Node 22: file-type, pdf-to-img, nanoid and helmet all require Node 22+.
# Build from the REPO ROOT (the workspace lockfile lives there):
#   docker build -f apps/api/Dockerfile -t readam-api .
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
RUN npm ci -w @readam/api --include-workspace-root=false --no-audit --no-fund
COPY apps/api/tsconfig.json apps/api/tsconfig.build.json ./apps/api/
COPY apps/api/src ./apps/api/src
RUN npm run build -w @readam/api

# Runtime: compiled JS only. No TypeScript, tsx or build step runs when the container starts.
# The server binds 0.0.0.0:$PORT. Render injects PORT at runtime, which overrides the 8080 default here.
FROM node:22-slim AS runtime
ENV NODE_ENV=production \
    PORT=8080
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
RUN npm ci -w @readam/api --include-workspace-root=false --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY apps/api/prompts ./apps/api/prompts
WORKDIR /app/apps/api
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server.js"]
