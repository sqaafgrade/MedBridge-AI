import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="error-page">
      <h1>Page not found</h1>
      <p>Return to the healthcare supply intelligence platform.</p>
      <Link className="btn btn-primary" href="/">
        Go to MedBridge AI
      </Link>
    </main>
  );
}
