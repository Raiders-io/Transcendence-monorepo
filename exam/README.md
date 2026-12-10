# Context

This project has been created as part of the 42 curriculum by yabokhar.

# Introduction

The Exam service is a backend microservice for creating exams, managing questions, and submitting and grading exam attempts. It is built with AdonisJS and PostgreSQL, and uses the shared Redis-backed broker to publish exam events.

# Documentation

- [Database schema and migrations](DATABASE.MD)
- [Broker events and payloads](EVENTS.MD)

The HTTP API is mounted under `/api/v1`. Exam routes require a bearer token, which the service verifies through the Auth service. The API Gateway forwards `/api/v1/questions`, `/api/v1/exam-authorings`, and `/api/v1/exam-papers` to this service.

# Features

- Create, list, update, and delete questions and exam authorings.
- Organize exams with tags and optional lesson relationships.
- Start an exam attempt, save answers, and submit it for grading.
- Publish broker events when questions or exams are changed and when an exam paper is submitted.
- Store exam data and graded attempts in PostgreSQL.

# AI / LLM Usage

LLM tools were used to help fetch documentation, explain, and assist with debugging.

# Installation

## Requirements

- Docker Engine and Docker Compose.
- The shared Docker network `api-network`.
- The Deployment Redis service running on `api-network` when broker events are enabled.

## Run with the project services

From the `Transcendence` project root, create the shared networks and start the platform Redis service:

```sh
cd deployment
make network
make build-Backend-Auth-Service
docker compose -f srcs/compose.yml up -d redis
```

Then initialize and start Exam:

```sh
./start.sh -i
```

The setup script creates a default `.env` if none exists. The Exam API and its PostgreSQL database are started with Docker Compose. The API joins `api-network` so the gateway, Auth service, and shared Redis can reach it. In the generated environment, `AUTH_SERVICE_URL` resolves to `http://auth-api:3333` and Redis to `redis:6379` on that network. The API is reached through the gateway; its container port is not published on the host.

## Useful commands

```sh
docker compose ps
docker compose logs -f exam-api
docker compose logs -f postgresql
```

If Compose reports that `api-network` is missing, create it from Deployment with `make network` before starting Exam. If authenticated requests fail, check that Auth is running on `api-network` and that `AUTH_SERVICE_URL` is set to `http://auth-api:3333`.
