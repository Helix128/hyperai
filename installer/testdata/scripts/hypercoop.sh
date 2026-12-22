#!/bin/sh
# Stand-in for hypercoop's install.sh.
set -eu
printf 'install-script hypercoop skip=%s\n' "${HYPERCOOP_SKIP_SETUP:-}" >>"$HOME/calls.log"
[ ! -e "$HOME/fail-install-coop" ] || { echo 'Checksum mismatch' >&2; exit 1; }
# Hang with a child of our own, both ignoring signals, to check that cancelling
# stops the whole tree.
if [ -e "$HOME/hang" ]; then
    trap "" TERM INT HUP
    sh -c 'trap "" TERM INT HUP; sleep 37' &
    echo $! >"$HOME/child.pid"
    echo hanging
    wait
fi
dir=${HYPERCOOP_INSTALL_DIR:-"$HOME/.local/bin"}
mkdir -p "$dir"
cat >"$dir/hypercoop" <<'BIN'
#!/bin/sh
printf 'hypercoop %s\n' "$*" >>"$HOME/calls.log"
case $1 in
--version) echo 'hypercoop 2.0.0' ;;
setup | init)
    mkdir "$HOME/lock" 2>/dev/null || echo overlap >>"$HOME/calls.log"
    sleep 0.05
    rmdir "$HOME/lock" 2>/dev/null || :
    c=$4
    [ ! -e "$HOME/fail-$1-$c" ] || { echo "cannot $1 $c" >&2; exit 1; }
    if [ "$1" = init ] && [ -e "$HOME/differs" ]; then
        echo '.claude/rules/workflow.md: the existing configuration differs. Use --force to replace it' >&2
        exit 1
    fi
    if [ "$1" = setup ]; then
        : >"$HOME/coop-$c"
        echo "$HOME/.claude.json: updated"
        [ ! -e "$HOME/preserved" ] || echo '  mcpServers.hypercoop.command (existing value preserved)'
    fi
    ;;
doctor)
    state='not registered or disabled'
    [ ! -e "$HOME/coop-$3" ] || state=registered
    echo "$3 --version: not found"
    echo "$3: missing | MCP: $state | subagent limits: present"
    exit 1
    ;;
esac
BIN
chmod 755 "$dir/hypercoop"
echo "Installed hypercoop in $dir"
