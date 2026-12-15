FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends blender python3 python3-requests ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/nexus-blender
COPY worker.py blender_scene.py ./
CMD ["python3", "worker.py"]
