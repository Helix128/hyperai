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
--version) cat "$HOME/version-coop" 2>/dev/null || echo 'hypercoop 2.0.0' ;;
--help)
    [ ! -e "$HOME/fail-help" ] || exit 1
    echo 'usage: hypercoop <command>'
    [ -e "$HOME/old-coop" ] || echo '  hypercoop uninstall [--target <client>] [--yes]'
    ;;
update)
    [ ! -e "$HOME/fail-update-coop" ] || { echo 'hypercoop: update failed' >&2; exit 1; }
    [ -e "$HOME/stays-old" ] || rm -f "$HOME/old-coop"
    [ -e "$HOME/latest" ] || echo 'hypercoop 2.0.1' >"$HOME/version-coop"
    echo 'Updated hypercoop'
    ;;
uninstall)
    [ ! -e "$HOME/old-coop" ] || { echo 'unknown command: uninstall' >&2; exit 2; }
    # What an earlier version left in Codex, which status does not report.
    [ ! -e "$HOME/leftovers" ] || : >"$HOME/.codex/config.toml"
    rm -f "$HOME/.config/opencode/agents/worker.md"
    # The real tool may write a file again as it was.
    s=$HOME/.claude/settings.json
    [ ! -e "$s" ] || { b=$(cat "$s"); printf '%s' "$b" >"$s"; }
    [ ! -e "$HOME/fails-once" ] || { rm "$HOME/fails-once"; echo 'cannot uninstall' >&2; exit 1; }
    if [ "$2" = --target ]; then
        rm -f "$HOME/coop-$3"
    else
        rm -f "$HOME"/coop-*
        [ -e "$HOME/stays" ] || rm -f "$0"
    fi
    printf 'Removed:\n  %s\n' "$HOME/.claude/CLAUDE.md: the Hypercoop section"
    printf 'Kept:\n  %s\n' "$HOME/.claude/rules/workflow.md: you edited it"
    echo "The session database stays: $HOME/sessions.db (it is never deleted)."
    ;;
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
    [ ! -e "$HOME/slow-doctor" ] || sleep 30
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
