.PHONY: all build network env env-force run up down down-v clean clean-all clean-i list

# Variables
PROJECT      ?= backend-lesson
COMPOSE_FILE = ./docker-compose.yml
COMPOSE      = docker compose -p $(PROJECT)
NETWORK      = api-network
IMAGE        = lesson-api:local

# Colors for status lines (bold cyan / reset)
INFO  = \033[1;36m
RESET = \033[0m

all: run

build: env
	@printf '$(INFO)==> Building images$(RESET)\n'
	@$(COMPOSE) build

network:
	@printf '$(INFO)==> Generating networks $(RESET)\n'
	@docker network inspect api-network >/dev/null 2>&1 || docker network create --internal api-network
	@docker network inspect monitoring-network >/dev/null 2>&1 || docker network create --internal monitoring-network

env:
	@printf '$(INFO)==> Generating .env$(RESET)\n'
	@./start.sh -i

env-force:
	@printf '$(INFO)==> Regenerating .env$(RESET)\n'
	@./start.sh -i -f

run: up

up: network env
	@printf '$(INFO)==> Starting services$(RESET)\n'
	@$(COMPOSE) up -d --remove-orphans

down:
	@printf '$(INFO)==> Stopping containers$(RESET)\n'
	@$(COMPOSE) down --remove-orphans

down-v:
	@printf '$(INFO)==> Stopping containers and removing volumes$(RESET)\n'
	@$(COMPOSE) down -v --remove-orphans

clean: down
	@printf '$(INFO)==> Removing image $(IMAGE)$(RESET)\n'
	@docker rmi $(IMAGE) 2>/dev/null || true

clean-all: down-v
	@printf '$(INFO)==> Removing image $(IMAGE)$(RESET)\n'
	@docker rmi $(IMAGE) 2>/dev/null || true

clean-i:
	@printf '$(INFO)==> Removing image $(IMAGE)$(RESET)\n'
	@docker rmi $(IMAGE) 2>/dev/null || true

list:
	@printf '$(INFO)==> Project images$(RESET)\n'
	@$(COMPOSE) images
	@printf '$(INFO)==> Project containers$(RESET)\n'
	@$(COMPOSE) ps -a

