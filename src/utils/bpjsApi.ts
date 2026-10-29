// BPJS API utilities for signature generation and real API calls
export interface BpjsCredentials {
  consId: string;
  userKey: string;
  secretKey: string;
  baseUrl?: string;
}

export interface BpjsRequestParams {
  cardNumber?: string;
  serviceDate?: string;
}

export interface BpjsExecutionResult {
  success: boolean;
  statusCode: number;
  duration: number;
  data: unknown;
  error?: string;
  endpointUrl: string;
}

// Generate HMAC SHA256 signature as per BPJS specification
export async function generateBpjsSignature(
  consId: string,
  timestamp: string,
  secretKey: string
): Promise<string> {
  const message = `${consId}&${timestamp}`;
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secretKey);
  const messageData = encoder.encode(message);

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign("HMAC", cryptoKey, messageData);
  const signatureArray = new Uint8Array(signature);
  return btoa(String.fromCharCode(...signatureArray));
}

// Generate timestamp (Unix seconds)
export function generateBpjsTimestamp(): string {
  return Math.floor(Date.now() / 1000).toString();
}

// Generate required headers for BPJS API
export async function generateBpjsHeaders(
  credentials: BpjsCredentials
): Promise<Record<string, string>> {
  const timestamp = generateBpjsTimestamp();
  const signature = await generateBpjsSignature(
    credentials.consId,
    timestamp,
    credentials.secretKey
  );

  return {
    "Content-Type": "application/json; charset=utf-8",
    "X-cons-id": credentials.consId,
    "X-timestamp": timestamp,
    "X-signature": signature,
    user_key: credentials.userKey,
  };
}

// Mapping of BPJS endpoints
export const BPJS_ENDPOINT_TEMPLATES: Record<string, string> = {
  peserta: "/vclaim-rest/Peserta/nokartu/{cardNumber}/tglSEP/{serviceDate}",
  poli: "/vclaim-rest/referensi/poli/GIG",
  dokter: "/vclaim-rest/referensi/dokter/1",
  "status-pulang": "/vclaim-rest/referensi/carakeluar",
  diagnosa: "/vclaim-rest/referensi/diagnosa/A00",
  obat: "/vclaim-rest/referensi/obatprb/paracetamol",
  riwayat:
    "/vclaim-rest/monitoring/HistoriPelayanan/NoKartu/{cardNumber}/tglMulai/{serviceDate}/tglAkhir/{serviceDate}",
  rujukan: "/vclaim-rest/Rujukan/{cardNumber}",
};

// Build endpoint path with dynamic parameters
export function buildEndpointPath(
  endpointId: string,
  params?: BpjsRequestParams
): string {
  const template =
    BPJS_ENDPOINT_TEMPLATES[endpointId] ||
    `/vclaim-rest/Peserta/nokartu/{cardNumber}/tglSEP/{serviceDate}`;

  const card = params?.cardNumber || "0000000000001";
  const date = params?.serviceDate || new Date().toISOString().split("T")[0];

  return template
    .replace(/{cardNumber}/g, card)
    .replace(/{serviceDate}/g, date)
    .replace(/{startDate}/g, date)
    .replace(/{endDate}/g, date);
}

// Execute real request to BPJS endpoint
export async function executeBpjsApi(
  credentials: BpjsCredentials,
  endpointId: string,
  params?: BpjsRequestParams
): Promise<BpjsExecutionResult> {
  const path = buildEndpointPath(endpointId, params);
  const headers = await generateBpjsHeaders(credentials);

  // In browser development, proxy through /bpjs-api to bypass CORS restriction from BPJS server.
  // In production or custom setup, user can provide their custom proxy baseUrl.
  const baseUrl = credentials.baseUrl || "/bpjs-api";
  const fullUrl = `${baseUrl}${path}`;

  const startTime = performance.now();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000); // 12 seconds timeout

    const response = await fetch(fullUrl, {
      method: "GET",
      headers,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    const duration = Math.round(performance.now() - startTime);

    let data: unknown = null;
    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      try {
        data = await response.json();
      } catch {
        data = await response.text();
      }
    } else {
      data = await response.text();
    }

    return {
      success: response.ok,
      statusCode: response.status,
      duration,
      data,
      endpointUrl: path,
    };
  } catch (err: unknown) {
    const duration = Math.round(performance.now() - startTime);
    const errorMsg =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Request Timeout (12s)"
          : err.message
        : "Network error";

    return {
      success: false,
      statusCode: err instanceof Error && err.name === "AbortError" ? 408 : 500,
      duration,
      data: null,
      error: errorMsg,
      endpointUrl: path,
    };
  }
}
