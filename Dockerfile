# Build the static Vite site, then serve it with nginx as in Fly's static-site guide.
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY packages/content/package.json packages/content/
COPY packages/format/package.json packages/format/
COPY packages/save/package.json packages/save/
COPY packages/sim/package.json packages/sim/
COPY tools/balance/package.json tools/balance/

# Playwright is a root devDependency. The image only needs the Vite build.
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
