# Serve the client and API from one production origin

The production deployment serves the browser client and the API from one origin, with API routes under `/api/v1`. This reduces credentialed CORS and cookie complexity and provides a simpler boundary for the confirmed HttpOnly cookie and CSRF protections than a cross-origin deployment.
