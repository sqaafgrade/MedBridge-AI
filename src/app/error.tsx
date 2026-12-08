'use client';
import { Button } from '@/components/ui/button';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="error-page">
      <h1>We couldn’t load this view.</h1>
      <p>Check your connection and retry. Your inventory has not been changed.</p>
      <Button onClick={reset}>Retry</Button>
    </main>
  );
}
