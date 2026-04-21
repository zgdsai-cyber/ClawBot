# ClawBot — Railway Backend
# Wraps ghcr.io/zeroclaw-labs/zeroclaw:debian with an entrypoint that
# generates config.toml from environment variables at container startup.

FROM ghcr.io/zeroclaw-labs/zeroclaw:debian

USER root

COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

VOLUME ["/zeroclaw-data"]

EXPOSE 42617

ENTRYPOINT ["/entrypoint.sh"]
