FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py local_v2.py local_settings.py class_indices.json ./
USER 10001
CMD ["uvicorn","app:app","--host","0.0.0.0","--port","8000"]
