# Multi-stage production Dockerfile for One DHS & One DSD People, Access and Culture (Rust)
FROM rust:1-slim-bookworm AS builder
WORKDIR /app

# Install OpenSSL/pkg-config only if needed; reqwest uses pure-Rust rustls-tls
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*

COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release

FROM debian:bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/* \
    && useradd -m -u 10001 pac

COPY --from=builder /app/target/release/one-pac-rust /app/one-pac-rust
COPY data /app/data
COPY public /app/public
RUN chown -R pac:pac /app

USER pac
ENV PORT=8080
ENV PAC_UNIT=dhs
ENV DATA_DIR=/app/data
ENV PUBLIC_DIR=/app/public
EXPOSE 8080

CMD ["/app/one-pac-rust"]
