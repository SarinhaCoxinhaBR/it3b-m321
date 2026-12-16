# Zwei Stufen: Die erste baut die Oberfläche mit Node, die zweite liefert sie
# mit nginx aus. Node und der Quelltext landen so nicht im fertigen Image.
# Der Build-Kontext ist das Wurzelverzeichnis des Repositorys.

# Stufe 1: bauen
FROM node:24-alpine AS build
WORKDIR /build
# Zuerst nur die Paketlisten kopieren. Solange sie gleich bleiben, nimmt Docker
# die installierten Pakete aus dem Cache.
COPY web-ui/package.json web-ui/package-lock.json ./
RUN npm ci
COPY web-ui/ ./
RUN npm run build

# Stufe 2: ausliefern
FROM nginx:1.28-alpine
COPY gateway/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /build/dist /usr/share/nginx/html
# EXPOSE dokumentiert den Port nur. Veröffentlicht wird er in
# docker-compose.yml, und zwar als einziger des ganzen Systems.
EXPOSE 8080
