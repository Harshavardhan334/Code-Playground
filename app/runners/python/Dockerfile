FROM python:3.12-slim
RUN useradd -ms /bin/bash runner
USER runner
WORKDIR /work
RUN mkdir -p /work && chmod 755 /work
CMD ["bash", "-lc", "python3 /work/main.py"]
