import { useEffect, useState } from "react";

type HealthState = "checking" | "available" | "unavailable";

export function App() {
  const [healthState, setHealthState] = useState<HealthState>("checking");

  useEffect(() => {
    const abortController = new AbortController();

    void fetch("/api/v1/health", { signal: abortController.signal })
      .then((response) => {
        setHealthState(response.ok ? "available" : "unavailable");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        setHealthState("unavailable");
      });

    return () => abortController.abort();
  }, []);

  return (
    <main className="foundation">
      <section className="foundation__panel" aria-labelledby="foundation-title">
        <p className="foundation__eyebrow">Inventory App</p>
        <h1 id="foundation-title">Workspace foundation</h1>
        <p>
          Client and API scaffolding are ready for the application shell.
        </p>
        <p className="foundation__status" role="status">
          API status: {healthState}
        </p>
      </section>
    </main>
  );
}
