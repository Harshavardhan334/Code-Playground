FROM debian:stable-slim
RUN apt-get update && apt-get install -y g++ bash && rm -rf /var/lib/apt/lists/*
RUN useradd -ms /bin/bash runner
USER runner
WORKDIR /work
RUN mkdir -p /work && chmod 755 /work
CMD ["bash", "-lc", "g++ -O2 -std=c++17 /work/main.cpp -o /tmp/a && /tmp/a"]
