FROM oven/bun:latest AS build

WORKDIR /app

COPY package.json ./
RUN bun install

ENV NODE_ENV=production

COPY index.ts ./
COPY src ./src

RUN bun build \
	--compile \
	--minify-whitespace \
	--minify-syntax \
	--outfile server \
	index.ts

FROM oven/bun:latest

WORKDIR /app

RUN apt-get update \
	&& apt-get install -y --no-install-recommends python3 python3-pip python3-venv python-is-python3 \
	&& rm -rf /var/lib/apt/lists/*

ENV PATH="/opt/venv/bin:${PATH}"

COPY pysigma ./pysigma
RUN python3 -m venv /opt/venv \
	&& pip install --no-cache-dir -r /app/pysigma/requirements.txt

COPY --from=build /app/server ./server
COPY --from=build /app/src/siem-agent/tools/shared/validate_sigma.py ./src/siem-agent/tools/shared/validate_sigma.py
COPY --from=build /app/src/siem-agent/tools/translator/translate_sigma.py ./src/siem-agent/tools/translator/translate_sigma.py

ENV NODE_ENV=production

CMD ["./server"]

EXPOSE 3002
