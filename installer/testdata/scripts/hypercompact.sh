#!/bin/sh
# Stand-in for hypercompact's install-release.sh.
set -eu
printf 'install-script hypercompact skip=%s\n' "${HYPERCOMPACT_SKIP_SETUP:-}" >>"$HOME/calls.log"
[ ! -e "$HOME/fail-install-compact" ] || { echo 'Error: checksum mismatch' >&2; exit 1; }
[ ! -e "$HOME/slow-compact" ] || sleep 2
dir=${HYPERCOMPACT_INSTALL_DIR:-"$HOME/.local/bin"}
mkdir -p "$dir"
cat >"$dir/hypercomp" <<'BIN'
#!/bin/sh
printf 'hypercomp %s\n' "$*" >>"$HOME/calls.log"
case $1 in
--version) echo 'hypercomp v1.1.0' ;;
install)
    mkdir "$HOME/lock" 2>/dev/null || echo overlap >>"$HOME/calls.log"
    sleep 0.05
    rmdir "$HOME/lock" 2>/dev/null || :
    [ ! -e "$HOME/fail-compact-$2" ] || { echo "hypercomp: cannot set up $2" >&2; exit 1; }
    : >"$HOME/compact-$2"
    echo "installed $2"
    ;;
status)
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
