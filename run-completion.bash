# Bash completion for ./run.sh.
# Loaded automatically by: eval "$(./run.sh completion)"
# or by sourcing run.sh from bash.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Extract a single-line array (COMMANDS, SERVICE_ORDER) from run.sh:
# the lists live there, in run.sh, as the single source of truth.
_run_completion_list() {
  sed -n "s/^$1=(\(.*\))$/\1/p" "$SCRIPT_DIR/run.sh"
}
COMMANDS="$(_run_completion_list COMMANDS)"
SERVICES="$(_run_completion_list SERVICE_ORDER)"

_run_completion() {
  local cur="${COMP_WORDS[COMP_CWORD]}"
  COMPREPLY=()
  if ((COMP_CWORD == 1)); then
    COMPREPLY=($(compgen -W "$COMMANDS $SERVICES" -- "$cur"))
  elif [[ " $SERVICES " == *" ${COMP_WORDS[1]} "* ]]; then
    local targets
    # `make -q` exits 1 when targets are out of date; ignore that status.
    targets="$(make -qp -C "$SCRIPT_DIR/${COMP_WORDS[1]}" 2>/dev/null |
      awk -F':' '/^[a-zA-Z0-9][^$#\/\t=]*:([^=]|$)/ {print $1}' | grep -v '^Makefile$' | sort -u)" || true
    COMPREPLY=($(compgen -W "$targets" -- "$cur"))
  fi
}

complete -F _run_completion ./run.sh run.sh
