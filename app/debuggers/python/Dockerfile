FROM python:3.12-slim
RUN useradd -m runner \
  && pip install --no-cache-dir --upgrade pip debugpy
USER runner
WORKDIR /work
ENTRYPOINT ["/bin/sh","-lc"]
