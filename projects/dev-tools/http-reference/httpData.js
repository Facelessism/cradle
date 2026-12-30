export const HTTP_STATUS_CLASSES = Object.freeze([
    { id: "all", label: "All Codes" },
    { id: "1xx", label: "1xx Info" },
    { id: "2xx", label: "2xx Success" },
    { id: "3xx", label: "3xx Redirect" },
    { id: "4xx", label: "4xx Client Error" },
    { id: "5xx", label: "5xx Server Error" },
]);

export const HTTP_STATUS_CODES = Object.freeze([
    {
        code: 100,
        cls: "1xx",
        title: "Continue",
        summary: "The server received the request headers and the client should proceed to send the request body.",
        useCase: "Large file uploads with Expect: 100-continue.",
    },
    {
        code: 101,
        cls: "1xx",
        title: "Switching Protocols",
        summary: "The server agrees to switch protocols as requested via the Upgrade header.",
        useCase: "Upgrading an HTTP/1.1 connection to WebSocket.",
    },
    {
        code: 103,
        cls: "1xx",
        title: "Early Hints",
        summary: "Sends preliminary response headers (such as Link preload hints) before the final HTTP message.",
        useCase: "Letting browsers preload critical CSS/JS while the server renders HTML.",
    },
    {
        code: 200,
        cls: "2xx",
        title: "OK",
        summary: "The request succeeded and the response contains the requested representation.",
        useCase: "Standard GET, PUT, PATCH, or DELETE success.",
    },
    {
        code: 201,
        cls: "2xx",
        title: "Created",
        summary: "The request succeeded and one or more new resources were created.",
        useCase: "POST /api/items returning the newly created resource and Location header.",
    },
    {
        code: 202,
        cls: "2xx",
        title: "Accepted",
        summary: "The request has been accepted for processing, but the work is not yet complete.",
        useCase: "Queuing background jobs, exports, or webhooks.",
    },
    {
        code: 204,
        cls: "2xx",
        title: "No Content",
        summary: "The server successfully processed the request and is returning no response body.",
        useCase: "DELETE requests or updating a resource without echoing it back.",
    },
    {
        code: 206,
        cls: "2xx",
        title: "Partial Content",
        summary: "The server is delivering only part of the resource due to a Range header sent by the client.",
        useCase: "Resumable downloads and HTML5 audio/video scrubbing.",
    },
    {
        code: 301,
        cls: "3xx",
        title: "Moved Permanently",
        summary: "The requested resource has been permanently moved to the URL in the Location header.",
        useCase: "SEO-friendly domain migrations and canonical URL redirects.",
    },
    {
        code: 302,
        cls: "3xx",
        title: "Found",
        summary: "The requested resource resides temporarily under a different URI.",
        useCase: "Temporary maintenance or login redirects.",
    },
    {
        code: 304,
        cls: "3xx",
        title: "Not Modified",
        summary: "Conditional GET indicates the client's cached copy is still fresh; no body is sent.",
        useCase: "ETag / If-None-Match and Last-Modified caching.",
    },
    {
        code: 307,
        cls: "3xx",
        title: "Temporary Redirect",
        summary: "Temporary redirect that strictly preserves the original HTTP method and body.",
        useCase: "Redirecting a POST request without converting it to GET.",
    },
    {
        code: 308,
        cls: "3xx",
        title: "Permanent Redirect",
        summary: "Permanent redirect that strictly preserves the original HTTP method and body.",
        useCase: "Permanent API endpoint moves for POST/PUT/DELETE.",
    },
    {
        code: 400,
        cls: "4xx",
        title: "Bad Request",
        summary: "The server could not understand the request due to malformed syntax or invalid payload.",
        useCase: "Invalid JSON syntax, missing required query params.",
    },
    {
        code: 401,
        cls: "4xx",
        title: "Unauthorized",
        summary: "Authentication is required and has failed or has not yet been provided.",
        useCase: "Missing, invalid, or expired Bearer token / session cookie.",
    },
    {
        code: 403,
        cls: "4xx",
        title: "Forbidden",
        summary: "The client is authenticated, but does not have permission to access the resource.",
        useCase: "Role-based access control (RBAC) denial.",
    },
    {
        code: 404,
        cls: "4xx",
        title: "Not Found",
        summary: "The server cannot find the requested resource at the specified URL.",
        useCase: "Unknown route or deleted record ID.",
    },
    {
        code: 405,
        cls: "4xx",
        title: "Method Not Allowed",
        summary: "The HTTP method is known by the server but is not supported by the target resource.",
        useCase: "Sending POST to a read-only GET endpoint.",
    },
    {
        code: 409,
        cls: "4xx",
        title: "Conflict",
        summary: "The request conflicts with the current state of the target resource.",
        useCase: "Duplicate unique email on signup or optimistic locking mismatch.",
    },
    {
        code: 413,
        cls: "4xx",
        title: "Content Too Large",
        summary: "The request payload is larger than the limits defined by the server.",
        useCase: "File upload exceeding the API gateway size limit.",
    },
    {
        code: 415,
        cls: "4xx",
        title: "Unsupported Media Type",
        summary: "The server refuses to accept the request because the payload format is unsupported.",
        useCase: "Sending text/plain to an endpoint requiring application/json.",
    },
    {
        code: 422,
        cls: "4xx",
        title: "Unprocessable Content",
        summary: "The request was well-formed syntactically, but failed semantic validation.",
        useCase: "Schema validation errors such as an invalid email format.",
    },
    {
        code: 429,
        cls: "4xx",
        title: "Too Many Requests",
        summary: "The client has sent too many requests in a given amount of time (rate limiting).",
        useCase: "API quota exceeded; pair with Retry-After header.",
    },
    {
        code: 500,
        cls: "5xx",
        title: "Internal Server Error",
        summary: "The server encountered an unexpected condition that prevented it from fulfilling the request.",
        useCase: "Unhandled exceptions or runtime crashes.",
    },
    {
        code: 502,
        cls: "5xx",
        title: "Bad Gateway",
        summary: "The server acting as a gateway or proxy received an invalid response from upstream.",
        useCase: "Reverse proxy (Nginx/CDN) unable to parse upstream app output.",
    },
    {
        code: 503,
        cls: "5xx",
        title: "Service Unavailable",
        summary: "The server is temporarily unable to handle the request due to overload or maintenance.",
        useCase: "Planned downtime or overloaded workers; pair with Retry-After.",
    },
    {
        code: 504,
        cls: "5xx",
        title: "Gateway Timeout",
        summary: "The gateway or proxy did not receive a timely response from the upstream server.",
        useCase: "Slow database query or hung upstream microservice.",
    },
]);

export const HTTP_METHODS = Object.freeze([
    { method: "GET", safe: true, idempotent: true, cacheable: true, body: "No", purpose: "Retrieve a representation of the target resource." },
    { method: "HEAD", safe: true, idempotent: true, cacheable: true, body: "No", purpose: "Same as GET, but returns headers only without a response body." },
    { method: "POST", safe: false, idempotent: false, cacheable: false, body: "Yes", purpose: "Submit data to create a resource or trigger a server-side action." },
    { method: "PUT", safe: false, idempotent: true, cacheable: false, body: "Yes", purpose: "Replace the target resource entirely with the request payload." },
    { method: "PATCH", safe: false, idempotent: false, cacheable: false, body: "Yes", purpose: "Apply partial modifications to a resource." },
    { method: "DELETE", safe: false, idempotent: true, cacheable: false, body: "Optional", purpose: "Delete the specified resource." },
    { method: "OPTIONS", safe: true, idempotent: true, cacheable: false, body: "No", purpose: "Describe communication options (e.g., CORS preflight requests)." },
]);

export const HTTP_HEADERS = Object.freeze([
    { name: "Authorization", direction: "Request", example: "Bearer <token>", desc: "Carries credentials to authenticate the client with the server." },
    { name: "Content-Type", direction: "Both", example: "application/json; charset=utf-8", desc: "Indicates the media type of the resource or payload body." },
    { name: "Accept", direction: "Request", example: "application/json", desc: "Informs the server which media types the client can process." },
    { name: "Cache-Control", direction: "Both", example: "public, max-age=3600", desc: "Directives controlling browser and intermediary caching behavior." },
    { name: "ETag", direction: "Response", example: '"v1-a8f4c9"', desc: "Opaque identifier for a specific version of a resource for conditional requests." },
    { name: "If-None-Match", direction: "Request", example: '"v1-a8f4c9"', desc: "Triggers a 304 Not Modified if the resource still matches the given ETag." },
    { name: "Location", direction: "Response", example: "https://api.example.com/items/42", desc: "Target URL for 3xx redirects or newly created 201 resources." },
    { name: "Retry-After", direction: "Response", example: "120", desc: "Seconds or HTTP-date indicating how long to wait before retrying (429 / 503)." },
    { name: "Access-Control-Allow-Origin", direction: "Response", example: "https://app.example.com", desc: "Specifies which origin is permitted to read the response via CORS." },
    { name: "Strict-Transport-Security", direction: "Response", example: "max-age=31536000; includeSubDomains", desc: "Instructs browsers to only access the site over HTTPS (HSTS)." },
    { name: "Content-Security-Policy", direction: "Response", example: "default-src 'self'", desc: "Restricts allowed sources of scripts, styles, and media to mitigate XSS." },
]);

export function filterStatusCodes(query = "", statusClass = "all") {
    const q = String(query || "").trim().toLowerCase();
    const cls = String(statusClass || "all");

    return HTTP_STATUS_CODES.filter((item) => {
        if (cls !== "all" && item.cls !== cls) return false;
        if (!q) return true;
        return (
            String(item.code).includes(q) ||
            item.title.toLowerCase().includes(q) ||
            item.summary.toLowerCase().includes(q) ||
            item.useCase.toLowerCase().includes(q)
        );
    });
}

export function filterHeaders(query = "") {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return HTTP_HEADERS;
    return HTTP_HEADERS.filter(
        (h) =>
            h.name.toLowerCase().includes(q) ||
            h.direction.toLowerCase().includes(q) ||
            h.desc.toLowerCase().includes(q)
    );
}