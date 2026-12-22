#!/bin/sh
# Tests public/install.sh against a stand-in release served on a loopback port.
# Usage: sh scripts/test-install.sh
set -u

root=$(cd "$(dirname "$0")/.." && pwd)
installer=$root/public/install.sh
setsid=$(command -v setsid)
work=$(mktemp -d) || exit 1
server=
trap 'if [ -n "$server" ]; then kill "$server" 2>/dev/null; fi; rm -rf "$work"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

mkdir "$work/release" "$work/tmp" "$work/bin" "$work/nosum"

# Stand-in program: records its arguments and whether standard input is a terminal.
cat >"$work/release/hyperai_linux_amd64" <<'FAKE'
#!/bin/sh
printf '%s\n' "$@" >"$FAKE_LOG"
if [ -t 0 ]; then echo "stdin=terminal"; else echo "stdin=other"; fi
if [ -n "${FAKE_SIGNAL:-}" ]; then kill -s "$FAKE_SIGNAL" "$PPID"; fi
exit "${FAKE_EXIT:-0}"
FAKE
cp "$work/release/hyperai_linux_amd64" "$work/release/hyperai_linux_arm64"
(cd "$work/release" && sha256sum hyperai_linux_amd64 hyperai_linux_arm64 >../good.txt)

# Stand-in uname, so the system and processor can be chosen.
cat >"$work/bin/uname" <<'UNAME'
#!/bin/sh
case ${1:-} in
-s) echo "${FAKE_OS:-Linux}" ;;
-m) echo "${FAKE_ARCH:-x86_64}" ;;
esac
UNAME
chmod +x "$work/bin/uname"

# A PATH without any checksum tool.
for tool in curl mktemp awk rm chmod; do
  ln -s "$(command -v "$tool")" "$work/nosum/$tool"
done
cp "$work/bin/uname" "$work/nosum/uname"

python3 -u -m http.server 0 --bind 127.0.0.1 --directory "$work/release" >"$work/server.log" 2>&1 &
server=$!
port=
tries=0
while [ -z "$port" ]; do
  port=$(sed -n 's/^Serving HTTP on .* port \([0-9]*\).*/\1/p' "$work/server.log")
  tries=$((tries + 1))
  [ "$tries" -le 100 ] || { echo "The stand-in server did not start."; cat "$work/server.log"; exit 1; }
  [ -n "$port" ] || sleep 0.1
done

export FAKE_LOG="$work/args"
export TMPDIR="$work/tmp"
base=http://127.0.0.1:$port
failures=0

fail() {
  echo "FAIL [$shell] $1"
  sed 's/^/    /' "$work/out"
  failures=$((failures + 1))
}

reset() {
  cp "$work/good.txt" "$work/release/checksums.txt"
  rm -f "$FAKE_LOG"
}

# Run the installer the way `curl | sh` does: the script is standard input.
# Without a controlling terminal, so the result does not depend on who runs the tests.
# Settings such as FAKE_EXIT=3 come first, then "--", then installer arguments.
install() {
  vars=
  while [ "$1" != -- ]; do
    vars="$vars $1"
    shift
  done
  shift
  # shellcheck disable=SC2086
  env HYPERAI_BASE_URL="$base" PATH="$work/bin:$PATH" $vars \
    "$setsid" -w "$(command -v "$shell")" -s -- "$@" <"$installer" >"$work/out" 2>&1
  status=$?
}

# expect NAME STATUS TEXT: check the exit code, a line of output and cleanup.
expect() {
  [ "$status" -eq "$2" ] || fail "$1: exit $status, expected $2"
  grep -qF -- "$3" "$work/out" || fail "$1: output lacks '$3'"
  [ -z "$(ls -A "$work/tmp")" ] || { fail "$1: temporary files left"; rm -rf "$work/tmp"/*; }
}

# refused NAME TEXT: the installer failed with TEXT and ran nothing.
refused() {
  expect "$1" 1 "$2"
  [ ! -e "$FAKE_LOG" ] || fail "$1: the program ran"
}

shells='sh'
if command -v dash >/dev/null 2>&1; then shells="sh dash"; else echo "dash not found, skipped"; fi

for shell in $shells; do
  reset
  install -- --tools compact,coop --yes 'two words' ''
  expect success 0 stdin=other
  printf '%s\n' --tools compact,coop --yes 'two words' '' >"$work/want"
  cmp -s "$work/want" "$FAKE_LOG" || fail "arguments changed"

  install FAKE_ARCH=aarch64 --
  expect arm64 0 stdin=other

  for code in 1 2 130; do
    install FAKE_EXIT=$code --
    expect "exit code $code" "$code" stdin=other
  done

  install FAKE_SIGNAL=TERM --
  expect "TERM while running" 143 stdin=other
  install FAKE_SIGNAL=HUP --
  expect "HUP while running" 129 stdin=other

  # With a terminal, the program reads from it although the script came through a pipe.
  rm -f "$FAKE_LOG"
  # shellcheck disable=SC2016
  env HYPERAI_BASE_URL="$base" PATH="$work/bin:$PATH" python3 -c '
import os, pty, sys
status = pty.spawn(["/bin/sh", "-c", "cat \"$1\" | \"$2\"", "sh", sys.argv[1], sys.argv[2]])
sys.exit(os.waitstatus_to_exitcode(status))
' "$installer" "$shell" </dev/null >"$work/out" 2>&1
  status=$?
  expect "terminal attached" 0 stdin=terminal

  reset
  sed 's/^[0-9a-f]\{8\}/00000000/' "$work/good.txt" >"$work/release/checksums.txt"
  install --
  refused "wrong checksum" "checksum does not match"

  # A name that only contains the asset name must not match.
  sed 's/$/.sig/' "$work/good.txt" >"$work/release/checksums.txt"
  install --
  refused "asset not listed" "does not list hyperai_linux_amd64"

  rm "$work/release/checksums.txt"
  install --
  refused "no checksums.txt" "could not be downloaded"

  reset
  mv "$work/release/hyperai_linux_amd64" "$work/held"
  install --
  refused "missing asset" "could not be downloaded"
  mv "$work/held" "$work/release/hyperai_linux_amd64"

  reset
  install FAKE_OS=Darwin --
  refused "unsupported system" "not supported"
  install FAKE_ARCH=riscv64 --
  refused "unsupported processor" "not supported"
  install PATH="$work/nosum" --
  refused "no checksum tool" "sha256sum or shasum"

  for bad in https://example.com "http://127.0.0.1.example.com:$port" \
    "http://127.0.0.1@example.com" "http://127.0.0.1:$port@example.com" \
    "http://localhost.example.com" "ftp://127.0.0.1" "http://127.0.0.1:x" \
    "http://127.0.0.1:x@127.0.0.2:$port" "http://localhost:@127.0.0.2:$port" \
    "http://[::1]:a@127.0.0.2:$port" "http://127.0.0.1:$port#@127.0.0.2:$port"; do
    install HYPERAI_BASE_URL="$bad" --
    refused "base address $bad" "loopback"
  done

  # A download cut at any byte runs nothing.
  size=$(wc -c <"$installer")
  n=1
  while [ "$n" -lt $((size - 1)) ]; do
    head -c "$n" "$installer" | env HYPERAI_BASE_URL="$base" PATH="$work/bin:$PATH" \
      "$setsid" -w "$(command -v "$shell")" >"$work/out" 2>&1
    if [ -e "$FAKE_LOG" ] || grep -q Downloading "$work/out"; then
      fail "script cut at byte $n still ran"
      break
    fi
    n=$((n + 1))
  done
done

if command -v shellcheck >/dev/null 2>&1; then
  shellcheck "$installer" "$root/scripts/test-install.sh" || failures=$((failures + 1))
else
  echo "shellcheck not found, skipped"
fi

if [ "$failures" -ne 0 ]; then
  echo "$failures check(s) failed."
  exit 1
fi
echo "install.sh: all checks passed ($shells)."
