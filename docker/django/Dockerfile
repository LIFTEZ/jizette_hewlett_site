# ==================== Builder Stage ====================
FROM python:3.12-slim-trixie AS builder
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

#get rid of pyc files
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_PYTHON_DOWNLOADS=0

WORKDIR /app

#set up virtual env
RUN uv venv /app/.venv --python 3.12
#update path
ENV PATH="/usr/src/app/.venv/bin:$PATH" \
    VIRTUAL_ENV="/usr/src/app/.venv"
# install dependencies
COPY requirements.txt requirements.txt 
RUN  uv pip install --no-cache -r ./requirements.txt

# ==================== Runtime Stage ====================
FROM python:3.12-slim-trixie AS runtime

# Set environment variables (same as builder)
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH" \
    VIRTUAL_ENV="/app/.venv"

# Create a non-root user for better security
RUN useradd --create-home --shell /bin/bash appuser

WORKDIR /app

# Copy only the virtual environment from the builder stage
COPY --from=builder /app/.venv /app/.venv

# Copy your Django application code
COPY ./backend/app /app

# Change ownership to non-root user
RUN chown -R appuser:appuser /app

# Switch to non-root user
USER appuser

EXPOSE 8000