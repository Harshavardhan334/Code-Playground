FROM eclipse-temurin:21-jdk
RUN apt-get update && apt-get install -y wget ca-certificates && rm -rf /var/lib/apt/lists/*
RUN mkdir -p /usr/share/java && \
    wget -qO /usr/share/java/gson.jar https://repo1.maven.org/maven2/com/google/code/gson/gson/2.11.0/gson-2.11.0.jar
RUN useradd -ms /bin/bash runner
USER runner
WORKDIR /work
RUN mkdir -p /work && chmod 755 /work
CMD ["bash", "-lc", "javac -cp /usr/share/java/gson.jar:/work /work/Solution.java /work/Main.java && java -cp /usr/share/java/gson.jar:/work Main"]
