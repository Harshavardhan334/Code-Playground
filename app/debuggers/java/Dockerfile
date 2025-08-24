FROM eclipse-temurin:21-jdk
# jdb is included with the JDK
RUN useradd -m runner
USER runner
WORKDIR /work
ENTRYPOINT ["/bin/sh","-lc"]
