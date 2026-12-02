# One DHS and One DSD People, Access and Culture, served by one Rust program.
# The pages are in site/ (exported from the published applications). Scripts, styles, pictures and media are
# taken from the published application images and from the complete division program when the image is built.
ARG DSD_WEB_IMAGE=us-central1-docker.pkg.dev/project-a2308cbb-5248-45d0-9aa/pac/one-dsd-pac-web:live-6aebf2d
ARG DHS_WEB_IMAGE=us-central1-docker.pkg.dev/project-a2308cbb-5248-45d0-9aa/pac/one-dhs-pac-web:live-f26a6f9

FROM ${DSD_WEB_IMAGE} AS dsdweb
FROM ${DHS_WEB_IMAGE} AS dhsweb

FROM rust:1-slim-bookworm AS builder
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release

FROM python:3.12-slim AS zone
COPY export/fetch_zone.py site/zone-files.txt /work/
RUN python3 /work/fetch_zone.py /work/zone-files.txt /zone/files

FROM debian:bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/* \
    && useradd -m -u 10001 pac
COPY --from=builder /app/target/release/one-pac-rust /app/one-pac-rust
COPY site /app/site
COPY --from=zone /zone/files /app/site/zone/files
COPY --from=dsdweb /app/.next/static /app/site/dsd/_next/static
COPY --from=dsdweb /app/public /app/site/dsd/public
COPY --from=dhsweb /app/.next/static /app/site/dhs/_next/static
COPY --from=dhsweb /app/public /app/site/dhs/public
# Owner, 2026-12-02: the repaired podcasts, with the clicks at speaker changes gone and the two voices
# levelled, laid over the copies the pinned web images carry. Same 52 paths in both units; nothing else in
# public/ is touched. Drop these two lines once the web images are rebuilt from branches that carry them.
COPY audio-fix/learning-media /app/site/dsd/public/learning-media
COPY audio-fix/learning-media /app/site/dhs/public/learning-media

USER pac
ENV PORT=8080
ENV PAC_UNIT=dhs
ENV SITE_DIR=/app/site
EXPOSE 8080
CMD ["/app/one-pac-rust"]
