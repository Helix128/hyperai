#!/bin/sh
# Stand-in for hypercompact's install-release.sh.
set -eu
printf 'install-script hypercompact skip=%s\n' "${HYPERCOMPACT_SKIP_SETUP:-}" >>"$HOME/calls.log"
[ ! -e "$HOME/fail-install-compact" ] || { echo 'Error: checksum mismatch' >&2; exit 1; }
[ ! -e "$HOME/slow-compact" ] || sleep 2
# Print without end, to check how often the screen redraws.
i=0
while [ -e "$HOME/flood" ]; do
    i=$((i + 1))
    echo "line $i"
    sleep 0.003
done
dir=${HYPERCOMPACT_INSTALL_DIR:-"$HOME/.local/bin"}
mkdir -p "$dir"
cat >"$dir/hypercomp" <<'BIN'
#!/bin/sh
printf 'hypercomp %s\n' "$*" >>"$HOME/calls.log"
case $1 in
--version) cat "$HOME/version-compact" 2>/dev/null || echo 'hypercomp v1.1.0' ;;
install)
    mkdir "$HOME/lock" 2>/dev/null || echo overlap >>"$HOME/calls.log"
    sleep 0.05
    rmdir "$HOME/lock" 2>/dev/null || :
    [ ! -e "$HOME/fail-compact-$2" ] || { echo "hypercomp: cannot set up $2" >&2; exit 1; }
    : >"$HOME/compact-$2"
    echo "installed $2"
    ;;
update)
    [ ! -e "$HOME/fail-update-compact" ] || { echo 'hypercomp: update failed' >&2; exit 1; }
    [ -e "$HOME/latest" ] || echo 'hypercomp v1.2.0' >"$HOME/version-compact"
    echo 'Updated hypercomp'
    ;;
uninstall)
    # What an earlier version left in Codex, which status does not report.
    [ ! -e "$HOME/leftovers" ] || : >"$HOME/.codex/config.toml"
    # The real tool may write a file again as it was.
    s=$HOME/.claude/settings.json
    [ ! -e "$s" ] || { b=$(cat "$s"); printf '%s' "$b" >"$s"; }
    [ ! -e "$HOME/fails-once" ] || { rm "$HOME/fails-once"; echo 'cannot uninstall' >&2; exit 1; }
    if [ "$2" = --yes ]; then
        rm -f "$HOME"/compact-*
        [ -e "$HOME/stays" ] || rm -f "$0"
    else
        rm -f "$HOME/compact-$2"
    fi
    echo uninstalled
    echo "Stored outputs and statistics were kept in $HOME/state."
    ;;
status)
    # A check that fails with several lines and terminal escapes.
    if [ -e "$HOME/noisy-status" ]; then
        printf 'warn one\n\033[2J\033[HPWNED\033]0;evil\007\nwarn three\nwarn four\nwarn five\nlast line\n'
        exit 1
    fi
    sep=
    printf '['
    for a in claude codex agy opencode; do
        v=false
        [ ! -e "$HOME/compact-$a" ] || v=true
        printf '%s{"agent":"%s","installed":%s}' "$sep" "$a" "$v"
        sep=,
    done
    echo ']'
    ;;
esac
BIN
chmod 755 "$dir/hypercomp"
echo "Installed hypercomp in $dir"
