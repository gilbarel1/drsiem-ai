"""
pySigma Microservice for SIGMA Rule Conversion
Provides endpoints for converting SIGMA rules to SIEM queries.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional
import logging
from functools import lru_cache

from sigma.collection import SigmaCollection
from sigma.backends.splunk import SplunkBackend
from sigma.pipelines.splunk import splunk_cim_data_model

# QRadar backend is not available (incompatible with pySigma 0.11+)
# The community qradar backend requires pySigma <0.9.0
QRADAR_AVAILABLE = False

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="pySigma Conversion Service", version="1.0.0")

# Enable CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request/Response Models
class ConvertRequest(BaseModel):
    rule: str = Field(..., description="SIGMA rule in YAML format")
    backend: str = Field(..., description="Target backend: splunk, qradar")
    output_format: Optional[str] = Field(None, description="Optional output format for backend")


class ConvertResponse(BaseModel):
    queries: List[str] = Field(..., description="Converted queries")
    backend: str
    rule_count: int


class ValidateRequest(BaseModel):
    rule: str = Field(..., description="SIGMA rule in YAML format")


class ValidateResponse(BaseModel):
    valid: bool
    error: Optional[str] = None
    rule_count: Optional[int] = None


class BackendInfo(BaseModel):
    name: str
    available: bool
    formats: List[str] = []


class BackendsResponse(BaseModel):
    backends: List[BackendInfo]


# Backend cache for performance
@lru_cache(maxsize=10)
def get_backend(backend_name: str, output_format: Optional[str] = None):
    """Get or create cached backend instance."""
    if backend_name.lower() == "splunk":
        if output_format == "data_model":
            return SplunkBackend(processing_pipeline=splunk_cim_data_model())
        return SplunkBackend()
    elif backend_name.lower() == "qradar":
        raise ValueError("QRadar backend is not available (incompatible with pySigma 0.11+). Use LLM fallback instead.")
    else:
        raise ValueError(f"Unsupported backend: {backend_name}")


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "service": "pySigma"}


@app.get("/backends", response_model=BackendsResponse)
async def list_backends():
    """List available backends and their capabilities."""
    backends = [
        BackendInfo(
            name="splunk",
            available=True,
            formats=["default", "data_model"]
        ),
        BackendInfo(
            name="qradar",
            available=QRADAR_AVAILABLE,
            formats=["default"]
        ),
    ]
    return BackendsResponse(backends=backends)


@app.post("/validate", response_model=ValidateResponse)
async def validate_sigma(request: ValidateRequest):
    """Validate SIGMA rule syntax."""
    try:
        rules = SigmaCollection.from_yaml(request.rule)
        return ValidateResponse(
            valid=True,
            rule_count=len(rules)
        )
    except Exception as e:
        logger.warning(f"Validation failed: {str(e)}")
        return ValidateResponse(
            valid=False,
            error=str(e)
        )


@app.post("/convert", response_model=ConvertResponse)
async def convert_sigma(request: ConvertRequest):
    """Convert SIGMA rule to target SIEM query."""
    try:
        # Parse SIGMA rule(s)
        rules = SigmaCollection.from_yaml(request.rule)
        logger.info(f"Parsed {len(rules)} rule(s) for conversion to {request.backend}")
        
        # Get backend
        backend = get_backend(request.backend, request.output_format)
        
        # Convert
        queries = backend.convert(rules)
        
        # Handle different return types
        if isinstance(queries, str):
            queries = [queries]
        elif not isinstance(queries, list):
            queries = list(queries)
        
        logger.info(f"Successfully converted {len(rules)} rule(s) to {len(queries)} query(ies)")
        
        return ConvertResponse(
            queries=queries,
            backend=request.backend,
            rule_count=len(rules)
        )
        
    except ValueError as e:
        # Backend not available or unsupported
        logger.error(f"Backend error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        # Parsing or conversion error
        logger.error(f"Conversion error: {str(e)}")
        raise HTTPException(
            status_code=422,
            detail=f"Failed to convert SIGMA rule: {str(e)}"
        )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")
