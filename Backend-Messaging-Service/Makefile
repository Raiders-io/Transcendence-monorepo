.PHONY: all up down down-v env env-force status stop-all clean clean-vol reset re network
NO_DIR = --no-print-directory
MAKE := $(MAKE) $(NO_DIR)
NAME = MessagingService

COMPOSE_FILE = ./compose.yml
PROJECT ?= messaging-api
ENV_FILE_SCRIPT = ./setup_env.sh
COMPOSE := docker compose -f $(COMPOSE_FILE) -p $(PROJECT)
BUILT_IMAGES := messaging-api:local

# Colors for status lines (bold cyan / reset)
INFO  = \033[1;36m
RESET = \033[0m

all:
	@$(MAKE) $(NAME)

$(NAME):
	@$(MAKE) up

build: env
	@printf '$(INFO)==> Building images$(RESET)\n'
	@$(COMPOSE) build

network:
	@printf '$(INFO)==> Ensuring network $(NETWORK)$(RESET)\n'
	@docker network inspect api-network >/dev/null 2>&1 || docker network create --internal api-network
	@docker network inspect monitoring-network >/dev/null 2>&1 || docker network create --internal monitoring-network

env:
	@printf '$(INFO)==> Generating .env with $(ENV_FILE_SCRIPT)$(RESET)\n'
	@chmod +x $(ENV_FILE_SCRIPT)
	@$(ENV_FILE_SCRIPT) --non-interactive

env-force:
	@printf '$(INFO)==> Generating .env with $(ENV_FILE_SCRIPT) --force$(RESET)\n'
	@chmod +x $(ENV_FILE_SCRIPT)
	@$(ENV_FILE_SCRIPT) --non-interactive --force

up: network env
	@printf '$(INFO)==> Starting services$(RESET)\n'
	@$(COMPOSE) up -d

down:
	@printf '$(INFO)==> Stopping containers$(RESET)\n'
	@$(COMPOSE) down --remove-orphans

down-v:
	@printf '$(INFO)==> Stopping containers and removing volumes$(RESET)\n'
	@$(COMPOSE) down -v --remove-orphans

list:
	@printf '$(INFO)==> Project images$(RESET)\n'
	@$(COMPOSE) images
	@printf '$(INFO)==> Project containers$(RESET)\n'
	@$(COMPOSE) ps -a

status:
	@docker image ls
	@docker ps -a

stop-all:
	docker stop $(shell docker ps -q)

clean:
	docker system prune --all -f

clean-vol:
	docker volume rm $(shell docker volume ls -q)

reset:
	@$(MAKE) stop-all || true
	@$(MAKE) clean  || true
	@$(MAKE) clean-vol || true

re: clean all
