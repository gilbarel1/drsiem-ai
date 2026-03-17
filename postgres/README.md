# DR-SIEM PostgreSQL Database

PostgreSQL 18 database setup for the DR-SIEM project.

## Configuration

- **Database Name**: dr-siem
- **User**: admin
- **Password**: Stored in `.env` file
- **Port**: 5432
- **Container Name**: dr-siem-db

## Getting Started

1. Start the database:
   ```bash
   docker-compose up -d
   ```

2. Check the database status:
   ```bash
   docker-compose ps
   ```

3. View logs:
   ```bash
   docker-compose logs -f postgres
   ```

4. Stop the database:
   ```bash
   docker-compose down
   ```

5. Stop and remove all data:
   ```bash
   docker-compose down -v
   ```

## Connection String

```
postgresql://admin:jrBsPej1DjsW0r0qy14soDgaGchrE2OV@localhost:5432/dr-siem
```

## Accessing the Database

Connect using psql:
```bash
docker exec -it dr-siem-db psql -U admin -d dr-siem
```

Or from your application using the connection string above.

## Data Persistence

Database data is persisted in a Docker volume named `postgres_data`.
