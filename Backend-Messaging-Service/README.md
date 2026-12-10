# Messaging Service

## Context

_This project has been created as part of the 42 curriculum by halnuma._

This project is a service for the [Transcendence](https://github.com/Raiders-io/Transcendence) project. It handles conversations and real-time messaging between users.

It exposes two levels :

- `API` : load the list of conversations and the message
  history.
- `WebSocket` : create/join conversations and send messages

## Documentation

For detailed documentation :

- Architecture : [arch.md](Arch/arch.md)
- Database schema : [database.md](Arch/database.md)
- API DOC : [API.md](Arch/API.md)

### AI usage

In this project AI was used to get familiar with the AdonisJS environment, improve the code syntax and support the thinking behind the architectural design of the WebSocket implementation.

## Features

- Real-time messaging with WebSocket (Socket.io)
- Message history and conversation listing with API
- Token verification with auth-api
- Cleanup: when a user is deleted, conversations left with no participant are removed, via the event broker

## Installation

You need to fill in the environment variables in the `.env` file. The provided script generates all of them automatically.

To set up the `.env` file:

```sh
make env
```

or

```sh
chmod +x ./setup_env.sh && ./setup_env.sh
```

## Docker

### Docker network

The service communicates with the other services (the API gateway, the auth-api) through a shared external network, `api-network`. It must exist before starting the service.

To create this network if you are using only this repository, you will need to execute this command :

```sh
docker network create api-network 2>&1 | grep -q 'Error' || true
```

The `2>&1 | grep -q 'Error' || true` part ignores the error if the network already exists.

### Docker compose

To build and start all the containers :

```sh
docker compose up -d
```

Or using the Makefile, which also creates the network before :

```sh
make up
```

### Make commands

- `make up` : Create the network and start the service
- `make down` : Stop the service (keeps the database volume)
- `make down-v` : Stop the service and remove volumes
- `make env` : Generate the .env file and fills it
