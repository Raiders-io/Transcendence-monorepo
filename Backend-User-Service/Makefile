# Variables
COMPOSE_FILE = ./docker-compose.yml
COMPOSE      = docker compose -f $(COMPOSE_FILE)
IMAGE        = user-api:local
SCRIPT = ./start.sh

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
	@printf '$(INFO)==> Generating .env with $(SCRIPT)$(RESET)\n'
	@$(SCRIPT) -i --env-only

env-force:
	@printf '$(INFO)==> Force generating .env with $(SCRIPT)$(RESET)\n'
	@$(SCRIPT) -i -f --env-only

up: network env
	@printf '$(INFO)==> Starting services$(RESET)\n'
	@$(COMPOSE) up -d --remove-orphans

run: up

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

.PHONY: build network env run all up down down-v clean clean-all clean-i list stop
