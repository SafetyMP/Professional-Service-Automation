# Rebuild the upstream gosu 1.20 sources with an updated toolchain and x/sys.
FROM --platform=$BUILDPLATFORM golang:1.27.4-alpine@sha256:70bd7ddea8b6cbe5d6943cde279d6b67feb10cc924fb9100d1d8757c1575b280 AS gosu-build
WORKDIR /build
ENV GOTOOLCHAIN=local CGO_ENABLED=0
COPY go.mod go.sum ./
RUN sha256sum go.mod go.sum > /tmp/checksums \
 && go mod download \
 && go mod verify \
 && sha256sum -c /tmp/checksums

ARG TARGETARCH
ARG TARGETVARIANT
RUN set -eu; \
    export GOOS=linux GOARCH="$TARGETARCH" GOPROXY=off; \
    if [ "$TARGETARCH" = arm ] && [ -n "$TARGETVARIANT" ]; then export GOARM="${TARGETVARIANT#v}"; fi; \
    go build -trimpath -mod=readonly -o /out/gosu github.com/tianon/gosu; \
    mkdir -p /out/licenses; \
    go version -m /out/gosu > /out/licenses/build-info.txt; \
    cat /out/licenses/build-info.txt; \
    cp "$(go env GOROOT)/LICENSE" /out/licenses/go.LICENSE; \
    cp "$(go env GOROOT)/PATENTS" /out/licenses/go.PATENTS; \
    for module in github.com/tianon/gosu github.com/moby/sys/user golang.org/x/sys; do \
        dir="$(go list -m -f '{{.Dir}}' "$module")"; \
        cp "$dir/LICENSE" "/out/licenses/${module##*/}.LICENSE"; \
        if [ -f "$dir/PATENTS" ]; then cp "$dir/PATENTS" "/out/licenses/${module##*/}.PATENTS"; fi; \
    done

FROM postgres:16-alpine@sha256:38fc304aa5b136f221507ef048367b45c83eb46f171b72bb944de128966a79d6
COPY --from=gosu-build --chmod=0755 /out/gosu /usr/local/bin/gosu
COPY --from=gosu-build /out/licenses/ /usr/local/share/doc/gosu/
RUN gosu --version && gosu nobody true && test "$(gosu postgres id -u)" = "$(id -u postgres)"
