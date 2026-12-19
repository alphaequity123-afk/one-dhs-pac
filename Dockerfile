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
# The One DSD site this copy links to. Without it, links fall back to the Railway site (lib/site-origins.ts).
ARG DSD_FRONT_DOOR_ORIGIN
ENV DSD_FRONT_DOOR_ORIGIN=$DSD_FRONT_DOOR_ORIGIN
ARG COMBINED_REVIEW
ENV COMBINED_REVIEW=$COMBINED_REVIEW
RUN npm run kb:build
# Gate the image on the DSD experience, including its portable media.
RUN if [ "$PAC_UNIT" = "dsd" ]; then \
    ./node_modules/.bin/vitest run --maxWorkers=2 \
      tests/program-integration.test.ts tests/in-practice.test.tsx \
      tests/black-minnesotans.test.tsx tests/dsd-navigation.test.ts \
      tests/adsa-series.test.tsx tests/essentials.test.ts \
      tests/ask-toolkit-walkthrough.test.tsx tests/resource-course-entry.test.ts \
      tests/essentials-toolkit.test.tsx tests/document-review.test.ts \
      tests/staff-decisions.test.ts tests/knowledge-organization.test.ts; \
    fi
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
COPY --from=build --chown=node:node /app/output/runtime/ ./
USER node
CMD ["node", "live-relay.cjs"]
