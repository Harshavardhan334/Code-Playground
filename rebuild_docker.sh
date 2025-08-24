#!/bin/bash

echo "Rebuilding all Docker images..."

# Build Java runner
echo "Building Java runner..."
cd app/runners/java
docker build -t runner-java:latest .
cd ../../..

# Build C++ runner
echo "Building C++ runner..."
cd app/runners/cpp
docker build -t runner-cpp:latest .
cd ../../..

# Build Python runner
echo "Building Python runner..."
cd app/runners/python
docker build -t runner-python:latest .
cd ../../..

# Build Java debugger
echo "Building Java debugger..."
cd app/debuggers/java
docker build -t debugger-java:latest .
cd ../../..

# Build C++ debugger
echo "Building C++ debugger..."
cd app/debuggers/cpp
docker build -t debugger-cpp:latest .
cd ../../..

# Build Python debugger
echo "Building Python debugger..."
cd app/debuggers/python
docker build -t debugger-python:latest .
cd ../../..

echo "All Docker images rebuilt successfully!"
echo "You can now test execution for all languages:"
echo "- Java: runner-java:latest, debugger-java:latest"
echo "- C++: runner-cpp:latest, debugger-cpp:latest" 
echo "- Python: runner-python:latest, debugger-python:latest"
