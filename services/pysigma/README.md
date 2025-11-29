# pySigma Microservice

Python FastAPI service for converting SIGMA rules to SIEM queries using the pySigma library.

## Setup

1. Create a virtual environment:
```bash
python -m venv venv
venv\Scripts\activate  # Windows
# or
source venv/bin/activate  # Linux/Mac
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

**Note:** The service requires `pyparsing` version 3.1.x for compatibility with pySigma. This is automatically handled by the requirements.txt file.

## Running

Start the service:
```bash
python main.py
```

The service will be available at `http://localhost:8000`

## API Documentation

Interactive API docs: `http://localhost:8000/docs`

### Endpoints

- `GET /health` - Health check
- `GET /backends` - List available backends
- `POST /validate` - Validate SIGMA rule syntax
- `POST /convert` - Convert SIGMA rule to SIEM query

### Example Usage

```bash
curl -X POST http://localhost:8000/convert \
  -H "Content-Type: application/json" \
  -d '{
    "rule": "title: Test\nlogsource:\n  category: process_creation\n  product: windows\ndetection:\n  sel:\n    CommandLine: test\n  condition: sel",
    "backend": "splunk"
  }'
```
