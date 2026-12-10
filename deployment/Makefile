NO_DIR = --no-print-directory
MAKE := $(MAKE) $(NO_DIR)
# MAKE := $(MAKE) -j $(NO_DIR)
NAME = ft_transcendance

PROJECT := deployment
ENV_FILE_SCRIPT = ./setup_env.sh
COMPOSE := docker compose -f srcs/compose.yml -p $(PROJECT)
COMPOSE_MON := $(COMPOSE) --profile monitoring
BUILT_IMAGES := api-gateway:local frontend-builder:local

# Colors for status lines (bold cyan / reset)
INFO  = \033[1;36m
RESET = \033[0m

USER = $(shell whoami)

all:
	@$(MAKE) $(NAME)

rebuild:
	@$(MAKE) network
	$(COMPOSE_MON) up -d --build --force-recreate --remove-orphans
	@$(MAKE) print-url

$(NAME): env network monitoring
	@$(MAKE) build-Frontend
	$(COMPOSE_MON) up -d --remove-orphans
	@$(MAKE) print-url

build-Frontend:
	$(COMPOSE) build frontend-builder

env:
	@printf '$(INFO)==> Generating .env with $(ENV_FILE_SCRIPT)$(RESET)\n'
	@chmod +x $(ENV_FILE_SCRIPT)
	@$(ENV_FILE_SCRIPT) --non-interactive

env-force:
	@printf '$(INFO)==> Generating .env with $(ENV_FILE_SCRIPT) --force$(RESET)\n'
	@chmod +x $(ENV_FILE_SCRIPT)
	@$(ENV_FILE_SCRIPT) --non-interactive --force

network:
	@printf '$(INFO)==> Generating networks $(RESET)\n'
	@docker network inspect public-network >/dev/null 2>&1 || docker network create public-network
	@docker network inspect api-network >/dev/null 2>&1 || docker network create --internal api-network
	@docker network inspect monitoring-network >/dev/null 2>&1 || docker network create --internal monitoring-network

print-url:
	@echo "\nURL : https://$(shell hostname):4443/ \n"

up: env network monitoring
	$(COMPOSE_MON) up -d
	
down:
	$(COMPOSE_MON) down --remove-orphans

down-v:
	$(COMPOSE_MON) down -v --remove-orphans

reload-config:
	$(COMPOSE_MON) up -d --force-recreate api-gateway
	$(COMPOSE_MON) exec nginx nginx -s reload

monitoring:
	cd srcs/nginx/ && ./use_monitoring.sh yes

no-monitoring:
	cd srcs/nginx/ && ./use_monitoring.sh no

ls: list
list:
	@docker ps --filter label=com.docker.compose.project=$(PROJECT)

status:
	@docker ps --filter label=com.docker.compose.project=$(PROJECT)

status-all:
	@docker ps -a --filter label=com.docker.compose.project=$(PROJECT)

stop:
	@$(COMPOSE_MON) stop

stop-all: stop

clean:
	@$(COMPOSE_MON) rm -f
	@docker image rm -f $(BUILT_IMAGES) 2>/dev/null || true

clean-all: clean

clean-all-volumes:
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

debug-print:
	@ls -Al -R --color=auto --ignore=.git

.PHONY : all build-all rebuild build_parallel quick env env-force network print-url up down down-v \
         reload-config monitoring no-monitoring \
         ls list status status-all stop stop-all clean clean-all clean-all-volumes reset fclean re debug-print
