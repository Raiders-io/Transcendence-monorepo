.PHONY : all clean fclean re debug debug-print AuthService env down down-v
NO_DIR = --no-print-directory
MAKE := $(MAKE) $(NO_DIR)
# MAKE := $(MAKE) -j $(NO_DIR)
NAME = AuthService

COMPOSE_FILE = ./compose.yml
ENV_FILE_SCRIPT = ./setup_env.sh
PROJECT := authapi
COMPOSE := docker compose -f $(COMPOSE_FILE) -p $(PROJECT)
BUILT_IMAGES := auth-api:local

# Colors for status lines (bold cyan / reset)
INFO  = \033[1;36m
RESET = \033[0m

all:
	@$(MAKE) $(NAME)

$(NAME): network env
	@$(MAKE) up

build: env
	@printf '$(INFO)==> Building images$(RESET)\n'
	@$(COMPOSE) build

network:
	@printf '$(INFO)==> Generating networks $(RESET)\n'
	@docker network create --internal api-network || true
	@docker network create --internal monitoring-network || true

env:
	@printf '$(INFO)==> Generating .env with $(ENV_FILE_SCRIPT)$(RESET)\n'
	@chmod +x $(ENV_FILE_SCRIPT)
	@$(ENV_FILE_SCRIPT) --non-interactive

env-force:
	@printf '$(INFO)==> Generating .env with $(ENV_FILE_SCRIPT) --force$(RESET)\n'
	@chmod +x $(ENV_FILE_SCRIPT)
	@$(ENV_FILE_SCRIPT) --non-interactive --force

up:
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
	docker ps

status-all:
	docker ps -a


stop-all:
	docker stop $(shell docker ps -q)

clean:
clean-all:
	docker system prune --all -f

clean-all-volumes:
	docker volume rm $(shell docker volume ls -q)

reset:
	@$(MAKE) stop-all || true
	@$(MAKE) clean-all  || true
	@$(MAKE) clean-all-volumes || true
	@$(MAKE) rm-volumes

fclean:
	@$(MAKE) clean-all

re:
	@$(MAKE) fclean
	@$(MAKE) all

debug-print:
	@ls -Al -R --color=auto --ignore=.git
