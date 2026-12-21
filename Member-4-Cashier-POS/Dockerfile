FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi
COPY server.js api.js ./
COPY public ./public
USER node
EXPOSE 3004
CMD ["node", "server.js"]
