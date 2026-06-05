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
	&& apt-get install -y --no-install-recommends python3 python3-pip python3-venv python-is-python3 git \
	&& rm -rf /var/lib/apt/lists/* \
	&& groupadd --system --gid 1001 appgroup \
	&& useradd --system --uid 1001 --gid appgroup --no-create-home appuser

ENV PATH="/opt/venv/bin:${PATH}"
ENV PYSIGMA_QRADAR_PYTHON="/opt/venv_qradar/bin/python"

COPY pysigma ./pysigma
RUN python3 -m venv /opt/venv \
	&& /opt/venv/bin/pip install --no-cache-dir -r /app/pysigma/requirements.txt \
	&& python3 -m venv /opt/venv_qradar \
	&& /opt/venv_qradar/bin/pip install --no-cache-dir --no-deps git+https://github.com/IBM/pySigma-backend-QRadar-AQL.git \
	&& /opt/venv_qradar/bin/pip install --no-cache-dir -r /app/pysigma/requirements-qradar.txt \
	&& chown -R appuser:appgroup /app /opt/venv /opt/venv_qradar

COPY --chown=appuser:appgroup --from=build /app/server ./server

ENV NODE_ENV=production

USER appuser

CMD ["./server"]

EXPOSE 3002
