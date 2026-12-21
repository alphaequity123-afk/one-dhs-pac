# Kelly's live voice: speech (ZONOS3-Mini, native ggml engine) and listening (Parakeet TDT 0.6B v2, int8 ONNX), CPU only.
# Everything the service needs is fetched and checked here, at build time: the engine source at a pinned commit, the
# model weights at pinned revisions with their SHA-256, and Kelly's voice, computed from her approved reference.
# Nothing is downloaded when the container starts.
#
#   docker build -t kelly-live-voice services/kelly-live-voice
#   docker run -p 8080:8080 -e KELLY_LIVE_VOICE_TOKEN=... kelly-live-voice
#
# GGML_NATIVE=ON tunes the engine to the build machine's CPU (use it only when the image runs on the same CPU type);
# the default build runs on any x86-64 CPU with AVX2 (every server CPU since 2013).

ARG ZONOS3_COMMIT=77a3bafdeb2eb2b99d1c15d2bf3339b6062bfc74
ARG ZONOS3_WEIGHTS_REV=8843977b1f3340c2bd8d7082692809ad5189e33c
ARG PARAKEET_REV=5493f90c6c3e427f793f61f4529a9d4038c54ca6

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
ARG PARAKEET_REV
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /models
RUN set -eu; \
    z="https://huggingface.co/Zyphra/ZONOS3-Mini/resolve/$ZONOS3_WEIGHTS_REV/gguf"; \
    p="https://huggingface.co/istupakov/parakeet-tdt-0.6b-v2-onnx/resolve/$PARAKEET_REV"; \
    mkdir -p zonos asr; \
    curl -fsSL --retry 5 -o zonos/backbone-ptq.gguf "$z/backbone-ptq.gguf"; \
    curl -fsSL --retry 5 -o zonos/zac-keep2.gguf "$z/zac-keep2.gguf"; \
    curl -fsSL --retry 5 -o spk-encoder.gguf "$z/spk-encoder.gguf"; \
    for f in config.json vocab.txt encoder-model.int8.onnx decoder_joint-model.int8.onnx; do \
      curl -fsSL --retry 5 -o "asr/$f" "$p/$f"; done; \
    printf '%s\n' \
      "66fceb6d73a8c30bde80249e4112bb308380ab7f3384fa11c8e4048115e4ceec  zonos/backbone-ptq.gguf" \
      "834e5b70b88294afc3c702a478487e0664dcc6b574c16fc6167d72444aabeafd  zonos/zac-keep2.gguf" \
      "9539f340b70be246005403b9c254732e180e85e0b3c57fb1973f0d6bc6c59bdc  spk-encoder.gguf" \
      "eaab520009b972fb278a2ecdadb80661031aac7d14cda8b23b6a89eefe1ddd1c  asr/config.json" \
      "ec182b70dd42113aff6c5372c75cac58c952443eb22322f57bbd7f53977d497d  asr/vocab.txt" \
      "cae99be49f7c3534ca5325aa268a824cea7892041683d52e2827d6797b1da93f  asr/encoder-model.int8.onnx" \
      "6f7419a468f5d001f29d80ff0fbaf11974232e92de5de69e98ac3b1598a527f4  asr/decoder_joint-model.int8.onnx" \
      | sha256sum -c -

# ---- 3. Kelly's voice: her speaker embedding, computed from her approved reference -----------------------------------
FROM debian:bookworm-slim AS kelly
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libopenblas0-pthread libgomp1 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=engine /opt/zonos3/ /opt/zonos3/
COPY --from=weights /models/spk-encoder.gguf /tmp/spk-encoder.gguf
COPY voice/kelly-reference.wav /tmp/kelly-reference.wav
RUN echo "f4994f4ec232d4a9ac3332f0a30ec6ecf4aab71665f5fc71f7223f2f4f7367d2  /tmp/kelly-reference.wav" | sha256sum -c - \
    && mkdir -p /models/kelly \
    && LD_LIBRARY_PATH=/opt/zonos3 /opt/zonos3/spk-encoder-cli /tmp/spk-encoder.gguf \
         --audio /tmp/kelly-reference.wav /models/kelly/kelly-embedding.npy --cpu

# ---- 4. The service ---------------------------------------------------------------------------------------------------
FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libopenblas0-pthread libgomp1 libsndfile1 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --home /app kelly
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --from=engine /opt/zonos3/zonos3-server /opt/zonos3/
COPY --from=engine /opt/zonos3/libggml*.so* /opt/zonos3/
COPY --from=weights /models/zonos /models/zonos
COPY --from=weights /models/asr /models/asr
COPY --from=kelly /models/kelly /models/kelly
COPY app.py README.md ./
COPY voice ./voice
ENV LD_LIBRARY_PATH=/opt/zonos3 KELLY_MODELS_DIR=/models KELLY_ENGINE_BIN=/opt/zonos3/zonos3-server \
    PORT=8080 PYTHONUNBUFFERED=1
USER kelly
EXPOSE 8080
# Ready once both models are loaded and warmed (about a minute); /health says "ready": true from then on.
HEALTHCHECK --interval=15s --timeout=5s --start-period=180s --retries=3 \
  CMD python -c "import json,urllib.request,os,sys; r=json.load(urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\",\"8080\")}/health')); sys.exit(0 if r.get('ready') else 1)"
# "::" listens on IPv6 and IPv4 alike (Railway's private network is IPv6).
CMD ["sh", "-c", "exec uvicorn app:app --host :: --port ${PORT} --workers 1 --timeout-keep-alive 30"]
