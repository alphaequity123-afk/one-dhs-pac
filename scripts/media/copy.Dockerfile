# A temporary service that copies the original application's files into this application's media bucket
# (scripts/media/copy-from-original.ts). It holds only the script, the file list and the signing helper.
FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY lib/media/bucket.ts lib/media/bucket.ts
COPY data/media/original-files.json data/media/original-files.json
COPY scripts/media/copy-from-original.ts scripts/media/copy-from-original.ts
CMD ["node", "scripts/media/copy-from-original.ts"]
