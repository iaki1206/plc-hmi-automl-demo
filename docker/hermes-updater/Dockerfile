FROM docker:cli
RUN apk add --no-cache git bash
WORKDIR /app
CMD ["sh", "-c", "echo 'Hermes Updater pornit. Prima verificare peste 7 zile.'; while true; do sleep 604800; /app/scripts/update_hermes.sh; done"]
