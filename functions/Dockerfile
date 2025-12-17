FROM node:20-slim

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm install

COPY . .

RUN npm run build

# Cloud Run expects the container to listen on port 8080
ENV PORT=8080

CMD [ "node", "lib/server.js" ]
