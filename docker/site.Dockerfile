# syntax=docker/dockerfile:1
# Image du site public. Construire depuis la racine :
#   docker build -f docker/site.Dockerfile --build-context contenu=./mon-export -t site .
# « ./mon-export » contient export-public.json. Sans lui : « Site en préparation ».
ARG NODE=node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
ARG NGINX=nginxinc/nginx-unprivileged:alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e

# Remplacé par --build-context contenu=<dossier>.
FROM scratch AS contenu

FROM ${NODE} AS construction
ENV NEXT_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=1
WORKDIR /depot
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=secret,id=ca,required=false \
  if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
  corepack enable && pnpm fetch
COPY . .
RUN --mount=type=secret,id=ca,required=false \
  if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
  pnpm install --frozen-lockfile --prefer-offline
COPY --from=contenu / /contenu/
# Photo facultative : la poser dans « ./mon-export », puis PHOTO_ACCUEIL=/contenu/photo.jpg.
ARG NOM_AFFICHE="" SITE_URL="" SITE_INDEXABLE="" CONTACT_ADRESSE="" MENTIONS_LEGALES="" PHOTO_ACCUEIL="" PHOTO_ALT=""
RUN EXPORT_PUBLIC=/contenu/export-public.json pnpm --filter site build

# L'image finale : des fichiers fixes et un serveur web sans privilège.
FROM ${NGINX} AS site
USER root
# CORRECTIFS=non saute la mise à jour du système, si son serveur est inaccessible.
ARG CORRECTIFS=oui
RUN if [ "$CORRECTIFS" = oui ]; then apk upgrade --no-cache; fi
USER 101
COPY docker/site.nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=construction /depot/apps/site/out /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --start-interval=2s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/"]
# Les scripts de démarrage de l'image écrivent dans la configuration : on s'en passe.
ENTRYPOINT []
CMD ["nginx", "-g", "daemon off;"]
