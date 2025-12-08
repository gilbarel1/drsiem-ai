/**
 * TypeScript bridge to pySigma Python microservice
 * Handles communication with the FastAPI service for SIGMA rule conversion
 */

import {
    InvalidSigmaRuleError,
    PySigmaServiceError,
    ServiceUnavailableError,
    UnsupportedBackendError,
} from "../shared/errors";

const PYSIGMA_SERVICE_URL =
  process.env.PYSIGMA_SERVICE_URL || "http://localhost:8000";
const REQUEST_TIMEOUT = 30000; // 30 seconds

interface ConvertResponse {
  queries: string[];
  backend: string;
  rule_count: number;
}

interface ValidateResponse {
  valid: boolean;
  error?: string;
  rule_count?: number;
}

interface BackendInfo {
  name: string;
  available: boolean;
  formats: string[];
}

interface BackendsResponse {
  backends: BackendInfo[];
}

/**
 * Make HTTP request with timeout and error handling
 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeout: number = REQUEST_TIMEOUT
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === "AbortError") {
      throw new PySigmaServiceError("Request timeout");
    }
    throw new ServiceUnavailableError();
  }
}

/**
 * Check if pySigma service is available
 */
export async function checkServiceHealth(): Promise<boolean> {
  try {
    const response = await fetchWithTimeout(
      `${PYSIGMA_SERVICE_URL}/health`,
      { method: "GET" },
      5000
    );
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Get list of available backends
 */
export async function getAvailableBackends(): Promise<BackendInfo[]> {
  try {
    const response = await fetchWithTimeout(
      `${PYSIGMA_SERVICE_URL}/backends`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      }
    );

    if (!response.ok) {
      throw new PySigmaServiceError(
        `Failed to fetch backends: ${response.statusText}`
      );
    }

    const data: BackendsResponse = await response.json();
    return data.backends;
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      throw error;
    }
    throw new PySigmaServiceError(
      `Failed to retrieve backends: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Validate SIGMA rule syntax
 */
export async function validateSigmaRule(rule: string): Promise<ValidateResponse> {
  try {
    const response = await fetchWithTimeout(
      `${PYSIGMA_SERVICE_URL}/validate`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rule }),
      }
    );

    if (!response.ok) {
      throw new PySigmaServiceError(
        `Validation request failed: ${response.statusText}`
      );
    }

    return await response.json();
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      throw error;
    }
    throw new PySigmaServiceError(
      `Failed to validate rule: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Convert SIGMA rule to target SIEM query using pySigma
 */
export async function convertWithPySigma(
  rule: string,
  backend: "splunk" | "qradar",
  outputFormat?: string
): Promise<string[]> {
  try {
    // First validate the rule
    const validation = await validateSigmaRule(rule);
    if (!validation.valid) {
      throw new InvalidSigmaRuleError(
        validation.error || "Invalid SIGMA rule syntax"
      );
    }

    // Perform conversion
    const response = await fetchWithTimeout(
      `${PYSIGMA_SERVICE_URL}/convert`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rule,
          backend,
          output_format: outputFormat,
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      
      if (response.status === 400) {
        throw new UnsupportedBackendError(backend);
      }
      
      if (response.status === 422) {
        throw new InvalidSigmaRuleError(
          errorData.detail || "Failed to convert SIGMA rule"
        );
      }

      throw new PySigmaServiceError(
        errorData.detail || `Conversion failed: ${response.statusText}`
      );
    }

    const data: ConvertResponse = await response.json();
    return data.queries;
  } catch (error) {
    // Re-throw known errors
    if (
      error instanceof InvalidSigmaRuleError ||
      error instanceof UnsupportedBackendError ||
      error instanceof ServiceUnavailableError ||
      error instanceof PySigmaServiceError
    ) {
      throw error;
    }

    // Wrap unknown errors
    throw new PySigmaServiceError(
      `Unexpected error during conversion: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Map format names to pySigma backend identifiers
 */
export function mapFormatToBackend(
  format: "SIGMA" | "Splunk SPL" | "QRadar AQL"
): "splunk" | "qradar" | null {
  switch (format) {
    case "Splunk SPL":
      return "splunk";
    case "QRadar AQL":
      return "qradar";
    default:
      return null;
  }
}
