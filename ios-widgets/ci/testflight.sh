#!/bin/bash
set -euo pipefail
: "${API_KEY_ID:?}" "${API_ISSUER_ID:?}" "${API_KEY_P8_B64:?}" "${RUNNER_TEMP:?}"
[[ "$API_KEY_ID" =~ ^[A-Z0-9]+$ ]]
[[ "$API_ISSUER_ID" =~ ^[a-fA-F0-9-]+$ ]]
DIRECTORIO=$(mktemp -d "$RUNNER_TEMP/asc.XXXXXX")
trap 'rm -rf "$DIRECTORIO"' EXIT
export DIRECTORIO
mkdir -p "$DIRECTORIO/.appstoreconnect/private_keys"
python3 - <<'PY'
import base64, os, pathlib
p = pathlib.Path(os.environ["DIRECTORIO"]) / ".appstoreconnect/private_keys" / ("AuthKey_" + os.environ["API_KEY_ID"] + ".p8")
p.write_bytes(base64.b64decode("".join(os.environ["API_KEY_P8_B64"].split()), validate=True))
p.chmod(0o600)
PY
shopt -s nullglob
IPAS=(export/*.ipa)
[[ ${#IPAS[@]} -eq 1 ]]
HOME="$DIRECTORIO" API_PRIVATE_KEYS_DIR="$DIRECTORIO/.appstoreconnect/private_keys" xcrun altool --upload-app -f "${IPAS[0]}" -t ios \
  --apiKey "$API_KEY_ID" --apiIssuer "$API_ISSUER_ID"
