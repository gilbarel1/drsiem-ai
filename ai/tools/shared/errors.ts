/**
 * Custom error types for pySigma integration
 */

export class PySigmaServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PySigmaServiceError";
  }
}

export class InvalidSigmaRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidSigmaRuleError";
  }
}

export class UnsupportedBackendError extends Error {
  constructor(backend: string) {
    super(`Backend '${backend}' is not supported or not available`);
    this.name = "UnsupportedBackendError";
  }
}

export class ServiceUnavailableError extends Error {
  constructor() {
    super("pySigma service is not running or unreachable");
    this.name = "ServiceUnavailableError";
  }
}
