#!/usr/bin/env bash
# Exercise actual JAR signing and verification with an ephemeral fixture on the JDK runner.
set -euo pipefail
verifier="$PWD/scripts/VerifyBundle.java"
test -f "$verifier"
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT
cd "$fixture"
keytool -genkeypair -keystore test.jks -storepass fixture -keypass fixture -alias test \
  -keyalg RSA -dname CN=Fixture -validity 1
echo fixture > payload
jar cf fixture.aab payload
jarsigner -keystore test.jks -storepass fixture fixture.aab test
pin=$(keytool -exportcert -keystore test.jks -storepass fixture -alias test | openssl dgst -sha256 -binary | od -An -v -tx1 | tr -d '[:space:]')
verify() { ANDROID_UPLOAD_CERT_SHA256="$1" java "$verifier" fixture.aab; }
reject() { if verify "$1"; then echo "Accepted invalid bundle or fingerprint" >&2; exit 1; fi; }
verify "$pin"
verify "$(echo "$pin" | sed 's/../&:/g;s/:$//')"
reject ""
reject "bad"
reject "$(printf '%064d' 0)"
cp fixture.aab signed.aab
echo tampered > payload
jar uf fixture.aab payload
reject "$pin"
mv signed.aab fixture.aab
echo unsigned > extra
jar uf fixture.aab extra
reject "$pin"
