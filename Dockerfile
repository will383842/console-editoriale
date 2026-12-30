# syntax=docker/dockerfile:1
# Image de la console privée. Construire depuis la racine : docker build -t console .
ARG NODE=node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f

# 1. Les paquets, puis la construction.
FROM ${NODE} AS construction
ENV NEXT_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=1
WORKDIR /depot
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Le secret « ca » est facultatif : il sert derrière un mandataire qui relit le trafic.
RUN --mount=type=secret,id=ca,required=false \
  if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
  corepack enable && pnpm fetch
COPY . .
RUN --mount=type=secret,id=ca,required=false \
  if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
  pnpm install --frozen-lockfile --prefer-offline \
  && pnpm --filter console build \
  && pnpm --filter outils construire /commandes

# 2. L'image finale : la console construite et rien d'autre.
FROM ${NODE} AS console
# CORRECTIFS=non saute la mise à jour du système, si son serveur est inaccessible.
ARG CORRECTIFS=oui
# Correctifs du système, et retrait des gestionnaires de paquets, inutiles ici.
RUN if [ "$CORRECTIFS" = oui ]; then apk upgrade --no-cache; fi \
  && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn* \
  && mkdir /donnees && chown node:node /donnees && chmod 700 /donnees
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 DONNEES_DIR=/donnees
WORKDIR /app/apps/console
COPY --from=construction /depot/apps/console/.next/standalone /app
COPY --from=construction /depot/apps/console/.next/static ./.next/static
COPY --from=construction /commandes ./outils
# Les commandes du dossier « outils » doivent trouver la bibliothèque de la base.
RUN ln -s /app/node_modules/.pnpm/better-sqlite3@*/node_modules/better-sqlite3 node_modules/better-sqlite3 \
  && test -e node_modules/better-sqlite3/package.json
USER node
VOLUME /donnees
EXPOSE 3000
# Ne dit rien : seul le code de sortie compte.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/connexion',{redirect:'manual'}).then(r=>process.exit(r.status<500?0:1),()=>process.exit(1))"]
CMD ["node", "server.js"]
