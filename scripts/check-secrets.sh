#!/usr/bin/env bash
# Fails if a tracked file looks like it holds a key. This repository is public.
set -euo pipefail
pattern='sk-ant-[A-Za-z0-9_-]{10}|xox[abprs]-[A-Za-z0-9-]{10}|xapp-[0-9]|sb_secret_[A-Za-z0-9]|sbp_[a-f0-9]{20}|tr_(dev|prod|stg)_[A-Za-z0-9]{10}|gh[pousr]_[A-Za-z0-9]{30}|AIza[A-Za-z0-9_-]{30}|eyJ[A-Za-z0-9_-]{20,}\.eyJ|-----BEGIN [A-Z ]*PRIVATE KEY'
if git ls-files -z ':!package-lock.json' ':!scripts/check-secrets.sh' | xargs -0 grep -nIE -- "$pattern"; then
  echo 'Something above looks like a key. Remove it and replace the key.' >&2
  exit 1
fi
echo 'No keys found.'
