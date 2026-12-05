import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="wrap py-28">
      <h1 className="text-5xl">This page is not in the filing.</h1>
      <p className="prose-fb mt-4">The address does not match any page on this site.</p>
      <Link href="/" className="btn btn-primary mt-8">
        Go to the research story
      </Link>
    </div>
  );
}
