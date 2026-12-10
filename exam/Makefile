.PHONY: all network env env-force up down down-v status stop

# Variables
COMPOSE_FILE = ./docker-compose.yml
SCRIPT = ./start.sh
PROJECT := exam
COMPOSE := docker compose -f $(COMPOSE_FILE) -p $(PROJECT)
BUILT_IMAGES := exam-api:local

# Colors for status lines (bold cyan / reset)
INFO  = \033[1;36m
RESET = \033[0m

all: up

build: env
	@printf '$(INFO)==> Building images$(RESET)\n'
	@$(COMPOSE) build

network:
	@printf '$(INFO)==> Generating networks $(RESET)\n'
	@docker network inspect api-network >/dev/null 2>&1 || docker network create --internal api-network
	@docker network inspect monitoring-network >/dev/null 2>&1 || docker network create --internal monitoring-network

env:
	@printf '$(INFO)==> Generating .env with $(SCRIPT)$(RESET)\n'
	@chmod +x $(SCRIPT)
	@$(SCRIPT) -i --env-only

env-force:
	@printf '$(INFO)==> Generating .env with $(SCRIPT) --force$(RESET)\n'
	@chmod +x $(SCRIPT)
	@$(SCRIPT) -i -f --env-only

up: network env
	@printf '$(INFO)==> Starting services$(RESET)\n'
	@$(COMPOSE) up -d --remove-orphans

status:
	@docker images $(BUILT_IMAGES)
	@echo ""
	@docker ps -a --filter label=com.docker.compose.project=$(PROJECT)

stop:
	@$(COMPOSE) stop

down:
	@printf '$(INFO)==> Stopping containers$(RESET)\n'
	@$(COMPOSE) down

down-v:
	@printf '$(INFO)==> Stopping containers and removing volumes$(RESET)\n'
	@$(COMPOSE) down -v

clean:
	@printf '$(INFO)==> Removing image $(BUILT_IMAGES)$(RESET)\n'
	@$(COMPOSE) rm -f
	@docker image rm -f $(BUILT_IMAGES) 2>/dev/null || true

clean-all: clean

clean-all-volumes:
	@printf '$(INFO)==> Removing all volumes for project $(PROJECT)$(RESET)\n'
	@docker volume ls -q --filter label=com.docker.compose.project=$(PROJECT) | xargs -r docker volume rm || true

reset:
	@$(MAKE) stop || true
	@$(MAKE) down || true
	@$(MAKE) clean-all || true
	@$(MAKE) clean-all-volumes || true

fclean:
	@$(MAKE) down-v
	@$(MAKE) clean-all
	@$(MAKE) clean-all-volumes

re:
	@$(MAKE) fclean
	@$(MAKE) all

.PHONY : all status stop down down-v clean clean-all clean-all-volumes reset fclean re
