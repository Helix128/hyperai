#!/bin/sh
# Downloads the HyperAI installer for Linux, checks its SHA-256, runs it and deletes it.
#
#   curl -fsSL https://helix128.github.io/hyperai/install.sh | sh
#   curl -fsSL https://helix128.github.io/hyperai/install.sh | sh -s -- --yes
#
# The braces make the shell read the whole script before running any of it,
# so a download that is cut short runs nothing.
{

die() {
  printf 'HyperAI: %s\n' "$1" >&2
  exit 1
}

# HYPERAI_BASE_URL exists for tests, so only addresses of this computer are accepted.
is_loopback() {
  case $1 in
    http://*) authority=${1#http://} ;;
    https://*) authority=${1#https://} ;;
    *) return 1 ;;
  esac
  authority=${authority%%/*}
  case $authority in
    127.0.0.1 | localhost | '[::1]') return 0 ;;
    127.0.0.1:* | localhost:*) port=${authority#*:} ;;
    '[::1]:'*) port=${authority#'[::1]:'} ;;
    *) return 1 ;;
  esac
  # Everything after the host must be digits, so "127.0.0.1:x@other:80" is refused.
  case $port in
    '' | *[!0-9]*) return 1 ;;
  esac
}

download() {
  if [ -n "${HYPERAI_BASE_URL:-}" ]; then
    # No redirects and no proxy, so the request stays on this computer.
    curl -fsSg --noproxy '*' --proto '=http,https' -o "$tmp/$1" "$base/$1"
  else
    curl -fsSL --proto '=https' -o "$tmp/$1" "$base/$1"
  fi || die "$base/$1 could not be downloaded. Nothing was run."
}

main() {
  set -u

  base=https://github.com/Helix128/hyperai/releases/latest/download
  if [ -n "${HYPERAI_BASE_URL:-}" ]; then
    is_loopback "$HYPERAI_BASE_URL" ||
      die "HYPERAI_BASE_URL is accepted only for loopback addresses such as http://127.0.0.1:8000. Nothing was run."
    base=${HYPERAI_BASE_URL%/}
  fi

  os=$(uname -s)
  arch=$(uname -m)
  case $os/$arch in
    Linux/x86_64 | Linux/amd64) asset=hyperai_linux_amd64 ;;
    Linux/aarch64 | Linux/arm64) asset=hyperai_linux_arm64 ;;
    *) die "$os on $arch is not supported. This script runs on Linux x64 or ARM64. On Windows, run in PowerShell: irm https://helix128.github.io/hyperai/install.ps1 | iex" ;;
  esac

  command -v curl >/dev/null 2>&1 || die "curl is required. Install it and run the command again."
  if command -v sha256sum >/dev/null 2>&1; then
    sha256=sha256sum
  elif command -v shasum >/dev/null 2>&1; then
    sha256='shasum -a 256'
  else
    die "sha256sum or shasum is required to check the download. Install one and run the command again."
  fi

  # mktemp creates a directory that only you can read.
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/hyperai.XXXXXX") || die "A temporary directory could not be created."
  trap 'rm -rf "$tmp"' EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM

  printf 'Downloading %s\n' "$asset"
  download checksums.txt
  download "$asset"

  expected=$(awk -v name="$asset" '{ sub(/\r$/, "") } $2 == name || $2 == "*" name { print $1 }' "$tmp/checksums.txt")
  [ -n "$expected" ] || die "checksums.txt does not list $asset. Nothing was run."
  # shellcheck disable=SC2086
  actual=$($sha256 "$tmp/$asset" | awk '{ print $1 }')
  [ "$actual" = "$expected" ] || die "The checksum does not match for $asset. Nothing was run."

  chmod 700 "$tmp/$asset" || die "$tmp/$asset could not be made executable."

  # Ctrl+C reaches the program too. Let it choose the exit code.
  trap : INT
  status=0
  # With `curl | sh`, standard input is this script, so give the program the terminal.
  if (: </dev/tty) 2>/dev/null; then
    "$tmp/$asset" "$@" </dev/tty || status=$?
  else
    "$tmp/$asset" "$@" || status=$?
  fi
  exit "$status"
}

main "$@"
}
