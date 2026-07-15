FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --omit=dev
COPY profile.json ./
COPY web ./web
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "web/server.mjs"]
