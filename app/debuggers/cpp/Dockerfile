FROM debian:stable-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends g++ lldb ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN useradd -m runner
USER runner
WORKDIR /work
ENTRYPOINT ["/bin/sh","-lc"]
