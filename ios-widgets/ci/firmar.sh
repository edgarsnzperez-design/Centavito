#!/bin/bash
set -euo pipefail

: "${RUNNER_TEMP:?}" "${CENTAVO_TEAM:?}" "${CENTAVO_BUNDLE_ID:?}" "${CENTAVO_APP_GROUP:?}"
: "${SUPABASE_PROJECT_REF:?}" "${SUPABASE_ANON_KEY:?}"
: "${MODO_FIRMA:?}"
[[ "$MODO_FIRMA" == "ad-hoc" || "$MODO_FIRMA" == "testflight" ]]
: "${CERTIFICADO_B64:?}" "${CERTIFICADO_PASSWORD:?}" "${PERFIL_APP_B64:?}" "${PERFIL_WIDGET_B64:?}"
[[ "$CENTAVO_TEAM" =~ ^[A-Z0-9]+$ ]]
[[ "$CENTAVO_BUNDLE_ID" =~ ^[a-zA-Z0-9.-]+$ ]]
[[ "$CENTAVO_APP_GROUP" =~ ^group\.[a-zA-Z0-9.-]+$ ]]
[[ "$SUPABASE_PROJECT_REF" =~ ^[a-z0-9]+$ ]]
[[ "$SUPABASE_ANON_KEY" =~ ^[a-zA-Z0-9._-]+$ ]]

TEMP_FIRMA=$(mktemp -d "$RUNNER_TEMP/centavo.XXXXXX")
LLAVERO="$TEMP_FIRMA/centavo.keychain-db"
CLAVE_LLAVERO=$(openssl rand -hex 24)
cleanup() {
  security delete-keychain "$LLAVERO" 2>/dev/null || true
  rm -f Config.local.xcconfig
  rm -rf "$TEMP_FIRMA"
}
trap cleanup EXIT
export TEMP_FIRMA
python3 - <<'PY'
import base64, os, pathlib
p = pathlib.Path(os.environ["TEMP_FIRMA"])
for variable, name in [
    ("CERTIFICADO_B64", "cert.p12"),
    ("PERFIL_APP_B64", "app.mobileprovision"),
    ("PERFIL_WIDGET_B64", "widget.mobileprovision"),
]:
    (p / name).write_bytes(base64.b64decode("".join(os.environ[variable].split()), validate=True))
PY
security create-keychain -p "$CLAVE_LLAVERO" "$LLAVERO"
security set-keychain-settings -lut 21600 "$LLAVERO"
security unlock-keychain -p "$CLAVE_LLAVERO" "$LLAVERO"
security import "$TEMP_FIRMA/cert.p12" -P "$CERTIFICADO_PASSWORD" -A -t cert -f pkcs12 -k "$LLAVERO"
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$CLAVE_LLAVERO" "$LLAVERO" >/dev/null
security list-keychains -d user -s "$LLAVERO" login.keychain-db

mkdir -p "$HOME/Library/MobileDevice/Provisioning Profiles"
mkdir -p "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
for TIPO in app widget; do
  security cms -D -i "$TEMP_FIRMA/$TIPO.mobileprovision" > "$TEMP_FIRMA/$TIPO.plist"
done
python3 - <<'PY'
import base64, json, os, pathlib, plistlib, shutil
p = pathlib.Path(os.environ["TEMP_FIRMA"])
team = os.environ["CENTAVO_TEAM"]
bundle = os.environ["CENTAVO_BUNDLE_ID"]
group = os.environ["CENTAVO_APP_GROUP"]
modo = os.environ["MODO_FIRMA"]
clave = os.environ["SUPABASE_ANON_KEY"]
if clave.startswith("eyJ"):
    segmento = clave.split(".")[1]
    claims = json.loads(base64.urlsafe_b64decode(segmento + "=" * (-len(segmento) % 4)))
    if claims.get("role") != "anon":
        raise SystemExit("La clave de Supabase debe ser anon.")
elif not clave.startswith("sb_publishable_"):
    raise SystemExit("Se requiere una clave pública de Supabase.")
ids = {}
for kind, appid in [("app", bundle), ("widget", bundle + ".widgets")]:
    profile = plistlib.loads((p / (kind + ".plist")).read_bytes())
    ent = profile["Entitlements"]
    if (ent.get("application-identifier") != team + "." + appid
        or group not in ent.get("com.apple.security.application-groups", [])
        or ent.get("get-task-allow", False)
        or profile.get("ProvisionsAllDevices", False)
        or bool(profile.get("ProvisionedDevices")) != (modo == "ad-hoc")):
        raise SystemExit("El perfil " + kind + " no coincide con el destino, equipo, bundle o App Group.")
    ids[kind] = profile["UUID"]
    for folder in ["Library/MobileDevice/Provisioning Profiles",
                   "Library/Developer/Xcode/UserData/Provisioning Profiles"]:
        shutil.copy(p / (kind + ".mobileprovision"), pathlib.Path.home() / folder / (ids[kind] + ".mobileprovision"))
cfg = {k: os.environ[k] for k in ["CENTAVO_TEAM", "CENTAVO_BUNDLE_ID", "CENTAVO_APP_GROUP",
                                  "SUPABASE_PROJECT_REF", "SUPABASE_ANON_KEY"]}
cfg.update(CENTAVO_SIGN_STYLE="Manual", CENTAVO_APP_PROFILE=ids["app"], CENTAVO_WIDGET_PROFILE=ids["widget"])
pathlib.Path("Config.local.xcconfig").write_text("".join(f"{k} = {v}\n" for k, v in cfg.items()))
options = dict(method="release-testing" if modo == "ad-hoc" else "app-store-connect", signingStyle="manual", teamID=team,
               signingCertificate="Apple Distribution",
               provisioningProfiles={bundle: ids["app"], bundle + ".widgets": ids["widget"]})
(p / "export.plist").write_bytes(plistlib.dumps(options))
PY
xcodegen generate
xcodebuild -project CentavoWidgets.xcodeproj -scheme Centavo -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$TEMP_FIRMA/Centavo.xcarchive" \
  CURRENT_PROJECT_VERSION="${GITHUB_RUN_NUMBER:-1}" archive
xcodebuild -exportArchive -archivePath "$TEMP_FIRMA/Centavo.xcarchive" \
  -exportOptionsPlist "$TEMP_FIRMA/export.plist" -exportPath export
