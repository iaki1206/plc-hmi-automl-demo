FROM python:3.11-slim

WORKDIR /app

RUN pip install --no-cache-dir pandas mysql-connector-python python-dotenv tqdm flask

COPY importer.py /app/importer.py

ENV PYTHONUNBUFFERED=1

CMD ["python", "-u", "/app/importer.py"]
