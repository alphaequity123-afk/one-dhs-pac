# John's live voice for Ask: speech only (ZONOS3-Mini, native ggml engine), CPU only. Built like services/kelly-live-voice.
# The engine and its weights are fetched here at pinned revisions and checked. John's recording is NOT in the image or
# in this public repository: it is added once to the service's private storage (see README.md).

ARG ZONOS3_COMMIT=77a3bafdeb2eb2b99d1c15d2bf3339b6062bfc74
ARG ZONOS3_WEIGHTS_REV=8843977b1f3340c2bd8d7082692809ad5189e33c

# ---- 1. The speech engine, built from source -------------------------------------------------------------------------
FROM rust:1-bookworm AS engine
ARG ZONOS3_COMMIT
ARG GGML_NATIVE=OFF
RUN apt-get update && apt-get install -y --no-install-recommends cmake libopenblas-dev git ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /src
RUN git clone https://github.com/Zyphra/ZONOS3-Mini.git zonos3 \
    && cd zonos3 && git checkout --detach "$ZONOS3_COMMIT" \
    && git submodule update --init --depth 1 servers/ggml/ggml third_party/zyphra-textnorm
RUN cmake -S zonos3/servers/ggml -B build -DCMAKE_BUILD_TYPE=Release \
      -DGGML_BLAS=ON -DGGML_BLAS_VENDOR=OpenBLAS -DGGML_NATIVE=$GGML_NATIVE \
      -DGGML_AVX=ON -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON -DGGML_BMI2=ON \
    && cmake --build build -j"$(nproc)" --target zonos3-server spk-encoder-cli \
    && mkdir -p /opt/zonos3 \
    && cp build/zonos3-server build/spk-encoder-cli /opt/zonos3/ \
    && find build -name 'libggml*.so*' -exec cp -a {} /opt/zonos3/ \; \
    && cp zonos3/LICENSE /opt/zonos3/LICENSE 2>/dev/null || true

# ---- 2. Model weights, pinned and checked ----------------------------------------------------------------------------
FROM debian:bookworm-slim AS weights
ARG ZONOS3_WEIGHTS_REV
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /models
RUN set -eu; \
    z="https://huggingface.co/Zyphra/ZONOS3-Mini/resolve/$ZONOS3_WEIGHTS_REV/gguf"; \
    mkdir -p zonos; \
    curl -fsSL --retry 5 -o zonos/backbone-ptq.gguf "$z/backbone-ptq.gguf"; \
    curl -fsSL --retry 5 -o zonos/zac-keep2.gguf "$z/zac-keep2.gguf"; \
    curl -fsSL --retry 5 -o spk-encoder.gguf "$z/spk-encoder.gguf"; \
    printf '%s\n' \
      "66fceb6d73a8c30bde80249e4112bb308380ab7f3384fa11c8e4048115e4ceec  zonos/backbone-ptq.gguf" \
      "834e5b70b88294afc3c702a478487e0664dcc6b574c16fc6167d72444aabeafd  zonos/zac-keep2.gguf" \
      "9539f340b70be246005403b9c254732e180e85e0b3c57fb1973f0d6bc6c59bdc  spk-encoder.gguf" \
      | sha256sum -c -

# ---- 3. The service ----------------------------------------------------------------------------------------------------
FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libopenblas0-pthread libgomp1 ffmpeg gosu \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --home /app john
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --from=engine /opt/zonos3/zonos3-server /opt/zonos3/spk-encoder-cli /opt/zonos3/
COPY --from=engine /opt/zonos3/libggml*.so* /opt/zonos3/
COPY --from=weights /models/zonos /models/zonos
COPY --from=weights /models/spk-encoder.gguf /models/spk-encoder.gguf
COPY app.py serve.py README.md ./
ENV LD_LIBRARY_PATH=/opt/zonos3 JOHN_MODELS_DIR=/models JOHN_ENGINE_BIN=/opt/zonos3/zonos3-server JOHN_PRIVATE_DIR=/private \
    PORT=8080 PYTHONUNBUFFERED=1
EXPOSE 8080
# One dual-stack socket on $PORT: IPv6 (Railway's private network) and IPv4 alike.
# The private storage is mounted as root, so it is handed to the service user before the service starts.
CMD ["sh", "-c", "mkdir -p /private && chown john /private && exec gosu john python serve.py"]
