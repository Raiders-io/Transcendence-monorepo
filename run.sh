#!/usr/bin/env bash
# Standalone replacement for deployment/Makefile: launches the main stack
# (deployment/srcs/compose.yml) and every service (ObjectStorage, Backend-Lesson,
# exam, Backend-User-Service, Backend_Auth-Service, Backend-Messaging-Service).
#
# Usage:
#   ./run.sh <env|env-force|up|down|down-v|services|list|help>   whole project
#   ./run.sh <service> [make targets...]                    one service
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Colors for status lines (bold magenta / bold red / reset), like the Makefiles
INFO=$'\033[1;35m'
ERR=$'\033[1;31m'
RESET=$'\033[0m'

# Per-service Makefile targets for each lifecycle command, mirroring the
# per-service Makefiles. A missing entry means the service's Makefile has no
# such target.
# Single source of truth for the command list: usage() and main() read it,
# and run-completion.bash / run-completion.zsh extract this exact line with
# sed, so keep it on a single line. Dispatch convention: <cmd> -> cmd_<cmd>
# with '-' replaced by '_'.
COMMANDS=(env env-force network up down down-v services list completion completion-install help)
declare -A CMD_HELP=(
  [env]="Generate the .env files (skipped when they already exist)"
  [env - force]="Regenerate the .env files, overwriting the existing ones"
  [network]="Create the docker networks (public, api, monitoring) if missing"
  [up]="Create the docker networks, start the main stack and every service"
  [down]="Stop and remove the containers of the stack and every service"
  [down - v]="Same as down, and remove the volumes where supported (data loss)"
  [services]="Start every service without the main stack"
  [list]="Print each service name and run its 'make list' target"
  [completion]="Print shell code enabling completion: eval \"\$(./run.sh completion)\""
  [completion - install]="Register completion permanently in ~/.zshrc or ~/.bashrc"
  [help]="Show this help"
)

SERVICE_ORDER=(ObjectStorage deployment Backend_Auth-Service Backend-User-Service Backend-Messaging-Service Backend-Lesson exam)

# Make targets run on every service for each lifecycle command, assuming all
# per-service Makefiles expose the same targets.
SERVICE_ENV_TARGETS=(env)
SERVICE_UP_TARGETS=(env all)
SERVICE_DOWN_TARGETS=(down)
SERVICE_LIST_TARGETS=(list)
SERVICE_DOWN_V_TARGETS=(down-v)

usage() {
  cat <<EOF
Usage:
  ./run.sh <command>                command applies to the stack AND every service
  ./run.sh <service> [make targets...]   one service, targets passed to make -C

Global commands:
EOF
  local c
  for c in "${COMMANDS[@]}"; do
    printf '  %-10s %s\n' "$c" "${CMD_HELP[$c]}"
  done
  cat <<EOF

Per-service commands (passed straight to 'make -C <service>'):
  ./run.sh <service> <make targets...>   any target of the service Makefile
  ./run.sh <service>                     default: start the service (up targets)

Services:
  ${SERVICE_ORDER[*]}
EOF
}

create_networks() {
  docker network inspect public-network >/dev/null 2>&1 || docker network create public-network
  docker network inspect api-network >/dev/null 2>&1 || docker network create --internal api-network
  docker network inspect monitoring-network >/dev/null 2>&1 || docker network create --internal monitoring-network
}

print_url() {
  echo
  printf '%bURL : https://%s:4443/%b\n' "$INFO" "$(hostname)" "$RESET"
  echo
}

service_make() {
  local service="$1"
  shift
  if [[ ! -f "$SCRIPT_DIR/$service/Makefile" ]]; then
    printf '%bError: %s/Makefile not found.%b\n' "$ERR" "$service" "$RESET" >&2
    exit 1
  fi
  printf '%b==> %s: make %s%b\n' "$INFO" "$service" "$*" "$RESET"
  make -C "$SCRIPT_DIR/$service" --no-print-directory "$@"
}

cmd_env() {
  for service in "${SERVICE_ORDER[@]}"; do
    service_make "$service" "${SERVICE_ENV_TARGETS[@]}"
  done
}

cmd_env_force() {
  for service in "${SERVICE_ORDER[@]}"; do
    service_make "$service" "${SERVICE_ENV_TARGETS[@]}-force"
  done
}

cmd_network() {
  create_networks
}

cmd_up() {
  create_networks
  for service in "${SERVICE_ORDER[@]}"; do
    service_make "$service" "${SERVICE_UP_TARGETS[@]}"
  done
}

cmd_services() {
  create_networks
  for service in "${SERVICE_ORDER[@]}"; do
    service_make "$service" "${SERVICE_UP_TARGETS[@]}"
  done
}

cmd_down() {
  for service in "${SERVICE_ORDER[@]}"; do
    service_make "$service" "${SERVICE_DOWN_TARGETS[@]}"
  done
}

cmd_down_v() {
  printf '%bWARNING: this will stop and remove every container and DELETE ALL VOLUMES.\nAll data stored in the databases and volumes will be permanently lost.%b\n' \
    "$ERR" "$RESET" >&2
  local reply
  read -r -p "Are you sure you want to delete? [y/N] " reply
  if [[ "$reply" != y && "$reply" != Y ]]; then
    printf '%bAborted: nothing was deleted.%b\n' "$INFO" "$RESET"
    return
  fi
  for service in "${SERVICE_ORDER[@]}"; do
    service_make "$service" "${SERVICE_DOWN_V_TARGETS[@]}"
  done
}

cmd_list() {
  local service
  for service in "${SERVICE_ORDER[@]}"; do
    printf '%b%s%b\n' "$INFO" "$service" "$RESET"
    if [[ ! -f "$SCRIPT_DIR/$service/Makefile" ]]; then
      printf '%s (no Makefile)\n' "$service"
      continue
    fi
    service_make "$service" "${SERVICE_LIST_TARGETS[@]}"
    echo ''
  done
}

start_single_service() {
  local service="$1"
  shift
  if (($# == 0)); then
    create_networks
    service_make "$service" "${SERVICE_UP_TARGETS[@]}"
  else
    service_make "$service" "$@"
  fi
}

# A subprocess cannot modify the caller's shell, so this only prints the code;
# the user registers it with: eval "$(./run.sh completion)" (bash and zsh).
cmd_completion() {
  cat <<EOF
if [ -n "\${ZSH_VERSION:-}" ]; then
  source '$SCRIPT_DIR/run-completion.zsh'
else
  source '$SCRIPT_DIR/run-completion.bash'
fi
EOF
}

# One-shot install: append the completion source line to the user's rc file,
# so completion works in every new shell without copy-pasting anything.
cmd_completion_install() {
  local rc_file completion_file line shell_name
  shell_name="$(basename "${SHELL:-bash}")"
  if [[ "$shell_name" == zsh ]]; then
    rc_file="$HOME/.zshrc"
    completion_file="run-completion.zsh"
  elif [[ "$shell_name" == bash ]]; then
    rc_file="$HOME/.bashrc"
    completion_file="run-completion.bash"
  else
    printf '%bUnsupported shell: %s (bash and zsh only).%b\n' \
      "$ERR" "$shell_name" "$RESET" >&2
    exit 1
  fi
  line="source '$SCRIPT_DIR/$completion_file'"
  if [[ -f "$rc_file" ]] && grep -Fq "$SCRIPT_DIR/$completion_file" "$rc_file"; then
    printf '%bCompletion is already registered in %s.%b\n' \
      "$INFO" "$rc_file" "$RESET"
    return
  fi
  {
    printf '\n# run.sh completion (added by: ./run.sh completion-install)\n'
    printf '%s\n' "$line"
  } >>"$rc_file"
  printf '%bAdded to %s:\n  %s\n%b' "$INFO" "$rc_file" "$line" "$RESET"
  printf 'Open a new terminal, or run: source %s\n' "$rc_file"
}

main() {
  local cmd="${1:-up}"

  case "$cmd" in
  help | -h | --help) usage ;;
  *)
    # Dispatch by convention: the command list is COMMANDS, and each command
    # maps to a cmd_<name> function with '-' replaced by '_'.
    local fn="cmd_${cmd//-/_}" service
    if [[ " ${COMMANDS[*]} " == *" $cmd "* ]] && declare -F "$fn" >/dev/null; then
      "$fn"
      return
    fi
    for service in "${SERVICE_ORDER[@]}"; do
      if [[ "$cmd" == "$service" ]]; then
        start_single_service "$service" "${@:2}"
        return
      fi
    done
    printf '%bUnknown command: %s%s\n' "$ERR" "$cmd" "$RESET" >&2
    usage
    exit 1
    ;;
  esac
}

# When executed, run normally. When sourced (from bash), register completion.
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  main "$@"
else
  # shellcheck source=run-completion.bash
  source "$SCRIPT_DIR/run-completion.bash"
fi
