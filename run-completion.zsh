# Zsh completion for ./run.sh (native completion system, no bashcompinit).
# Loaded automatically by: eval "$(./run.sh completion)"

SCRIPT_DIR="$(cd "$(dirname "${(%):-%x}")" && pwd)"

# Extract a single-line array (COMMANDS, SERVICE_ORDER) from run.sh:
# the lists live there, in run.sh, as the single source of truth.
_run_completion_list() {
  sed -n "s/^$1=(\(.*\))$/\1/p" "$SCRIPT_DIR/run.sh"
}
typeset -a _RUN_COMMANDS _RUN_SERVICES
_RUN_COMMANDS=(${="$(_run_completion_list COMMANDS)"})
_RUN_SERVICES=(${="$(_run_completion_list SERVICE_ORDER)"})

_run_completion_zsh() {
  local -a targets
  if ((CURRENT == 2)); then
    _describe -t command 'command' _RUN_COMMANDS
    _describe -t service 'service' _RUN_SERVICES
  elif ((CURRENT > 2)) && ((${_RUN_SERVICES[(Ie)${words[2]}]})); then
    targets=(${(f)"$(make -qp -C "$SCRIPT_DIR/${words[2]}" 2>/dev/null |
      awk -F':' '/^[a-zA-Z0-9][^$#\/\t=]*:([^=]|$)/ {print $1}' |
      grep -v '^Makefile$' | sort -u)"})
    ((${#targets})) && _describe -t target 'make target' targets
  fi
}

# Initialize the completion system if the caller has not done it yet.
if ((${+_comps} == 0)); then
  autoload -Uz compinit && compinit -D
fi
compdef _run_completion_zsh ./run.sh run.sh
