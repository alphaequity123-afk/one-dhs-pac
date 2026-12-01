# One container: the Rust front door (public port, Ask Live) in front of the complete application.
# Build from the repository root:  docker build -f pac-front/Dockerfile .
FROM rust:1-slim-bookworm AS front
WORKDIR /front
COPY pac-front/Cargo.toml pac-front/Cargo.lock ./
COPY pac-front/src ./src
COPY pac-front/assets ./assets
RUN cargo build --release --locked

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ARG DHS_DSD_ZONE_ORIGIN
ENV DHS_DSD_ZONE_ORIGIN=$DHS_DSD_ZONE_ORIGIN
ARG PAC_UNIT=dhs
ENV PAC_UNIT=$PAC_UNIT
RUN npm run kb:build
RUN npm run build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
ARG DHS_DSD_ZONE_ORIGIN
ENV DHS_DSD_ZONE_ORIGIN=$DHS_DSD_ZONE_ORIGIN
ARG PAC_UNIT=dhs
ENV PAC_UNIT=$PAC_UNIT
COPY --from=build --chown=node:node /app ./
COPY --from=front /front/target/release/pac-front /usr/local/bin/pac-front
USER node
ENV PORT=8080 APP_PORT=3000
EXPOSE 8080
CMD ["pac-front"]
