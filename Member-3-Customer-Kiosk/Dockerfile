FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3003
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server.js demo-menu.json ./
COPY public ./public
USER node
EXPOSE 3003
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch('http://127.0.0.1:3003/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
