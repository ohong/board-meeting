import Link from 'next/link';

export function Wordmark() {
  return (
    <Link className="brand" href="/" aria-label="Boardroom home">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      Boardroom
    </Link>
  );
}
