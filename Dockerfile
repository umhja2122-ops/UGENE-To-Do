# من جذر المشروع:  docker build -f server/Dockerfile -t ugene-server .
FROM node:22-alpine
WORKDIR /app
COPY server/ ./
COPY www/ ./www/
ENV PORT=8787 DATA_DIR=/data
VOLUME /data
EXPOSE 8787
CMD ["node", "server.js"]
