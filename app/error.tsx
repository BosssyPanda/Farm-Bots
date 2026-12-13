"use client";

// The route-level error boundary (bug S6, M1 step 8): a render that throws shows this instead of a blank page.
// Structure and copy only; the play lane styles it. It prints nothing to the console: the error object is
// handed to the framework, which reports it.
export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main>
      <h1>Something went wrong.</h1>
      <button type="button" onClick={() => reset()}>
        Try again
      </button>
    </main>
  );
}
