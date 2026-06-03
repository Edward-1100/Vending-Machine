FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN node scripts/seed.js
EXPOSE 3000
CMD ["node", "src/server.js"]
