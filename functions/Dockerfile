FROM node:20-slim

# Install FFmpeg and other build dependencies
RUN apt-get update && apt-get install -y \
    ffmpeg \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm install

COPY . .

RUN npm run build

# Cloud Run expects the container to listen on port 8080
ENV PORT=8080

CMD [ "node", "lib/server.js" ]
