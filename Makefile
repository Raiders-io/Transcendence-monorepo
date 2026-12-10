# Dumb wrapper: every target is forwarded to ./run.sh
#   make              -> ./run.sh           (defaults to 'up' inside run.sh)
#   make <targets...> -> ./run.sh <target>  (each target, in order)
.DEFAULT_GOAL := run

.PHONY: run FORCE
run:
	@./run.sh

%: FORCE
	@./run.sh $@

FORCE:

# prevent make from trying to rebuild this Makefile through the % rule
Makefile: ;
