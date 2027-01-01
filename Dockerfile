FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ARG DHS_DSD_ZONE_ORIGIN
ENV DHS_DSD_ZONE_ORIGIN=$DHS_DSD_ZONE_ORIGIN
# Which application this build serves: dhs (default) or dsd. See lib/unit.ts.
ARG PAC_UNIT=dhs
ENV PAC_UNIT=$PAC_UNIT
ARG PAC_LIMITED_SEARCH=0
ENV PAC_LIMITED_SEARCH=$PAC_LIMITED_SEARCH
# The One DSD site this copy links to. Without it, links fall back to the Railway site (lib/site-origins.ts).
ARG DSD_FRONT_DOOR_ORIGIN
ENV DSD_FRONT_DOOR_ORIGIN=$DSD_FRONT_DOOR_ORIGIN
RUN npm run kb:build
RUN npm run build

# Stage one copy of the media, catalog, standalone server and pre-deploy dependencies.
RUN node scripts/essentials/runtime.mjs
FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0
# Pages made on each request read these when the container runs, so they are carried over from the build.
ARG DHS_DSD_ZONE_ORIGIN
ENV DHS_DSD_ZONE_ORIGIN=$DHS_DSD_ZONE_ORIGIN
ARG PAC_UNIT=dhs
ENV PAC_UNIT=$PAC_UNIT
ARG PAC_LIMITED_SEARCH=0
ENV PAC_LIMITED_SEARCH=$PAC_LIMITED_SEARCH
COPY --from=build --chown=node:node /app/output/runtime/ ./
USER node
CMD ["node", "live-relay.cjs"]
