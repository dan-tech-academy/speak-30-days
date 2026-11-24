FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
RUN mkdir -p /models && node -e "const fs=require('node:fs'),c=require('node:crypto');(async()=>{const r=await fetch('https://raw.githubusercontent.com/GregorR/rnnoise-models/3eee541a283fd3b8f81b85b1748e3b9ccbefa04d/somnolent-hogwash-2018-09-01/sh.rnnn');if(!r.ok)throw Error('model download failed');const b=Buffer.from(await r.arrayBuffer());const h=c.createHash('sha256').update(b).digest('hex');if(h!=='70bb6685eb0c2a1d18e2918dca3fbfbd39317010b1802eb1b6ea73a92f3fdec0')throw Error('model checksum mismatch: '+h);fs.writeFileSync('/models/sh.rnnn',b)})().catch(e=>{console.error(e);process.exit(1)})"

WORKDIR /app
COPY container/server.mjs ./server.mjs
EXPOSE 8080
CMD ["node", "server.mjs"]
