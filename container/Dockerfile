FROM golang:1.27-trixie AS builder
# "latest" builds the newest CPA release tag at build time; set a tag such as v8.0.45 to pin one.
ARG CPA_VERSION=latest
ENV GOTOOLCHAIN=auto
WORKDIR /src
RUN set -eu; repo=https://github.com/router-for-me/CLIProxyAPI.git; tag="${CPA_VERSION}"; \
  if [ "$tag" = latest ]; then \
    tag=$(git ls-remote --tags --refs "$repo" | awk -F/ '{print $3}' | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -1); \
  fi; \
  echo "Building CPA $tag"; \
  git init -q . && git remote add origin "$repo" \
  && git fetch -q --depth 1 origin tag "$tag" && git checkout -q "$tag" \
  && printf '%s' "$tag" > /tmp/cpa-version
# Libraries that CPA's release still requires at a version with known vulnerabilities (govulncheck,
# 2026-12-18). Each is moved to its latest release before the build; set GO_PATCHES="" to build
# CPA's own versions.
ARG GO_PATCHES="golang.org/x/net github.com/pion/dtls/v3 github.com/klauspost/compress github.com/andybalholm/brotli"
RUN set -eu; for module in ${GO_PATCHES}; do go get "$module@latest"; done
RUN CGO_ENABLED=1 GOOS=linux go build -buildvcs=false \
  -ldflags="-s -w -X 'main.Version=$(cat /tmp/cpa-version)' -X 'main.Commit=$(git rev-parse HEAD)'" \
  -o /out/CLIProxyAPI ./cmd/server/

FROM debian:trixie-slim
# The dashboard follows CPA: "latest" takes the newest release. Pin a tag, and optionally its
# PANEL_SHA256, to freeze it.
ARG PANEL_VERSION=latest
ARG PANEL_SHA256=""
# upgrade applies Debian security fixes that came out after the base image was built.
RUN apt-get update && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends ca-certificates curl tzdata \
  && rm -rf /var/lib/apt/lists/*
RUN set -eu; base=https://github.com/router-for-me/Cli-Proxy-API-Management-Center/releases; \
  if [ "${PANEL_VERSION}" = latest ]; then url="$base/latest/download/management.html"; \
  else url="$base/download/${PANEL_VERSION}/management.html"; fi; \
  mkdir -p /panel && curl -fsSL --retry 5 --retry-all-errors -o /panel/management.html "$url"; \
  if [ -n "${PANEL_SHA256}" ]; then echo "${PANEL_SHA256}  /panel/management.html" | sha256sum -c -; fi
WORKDIR /CLIProxyAPI
COPY --from=builder /out/CLIProxyAPI ./CLIProxyAPI
COPY entrypoint.sh /entrypoint.sh
ENV MANAGEMENT_STATIC_PATH=/panel/management.html
EXPOSE 8317
ENTRYPOINT ["/entrypoint.sh"]
