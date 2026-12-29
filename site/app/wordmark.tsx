import { DocumentLink } from './document-link';

export function Wordmark() {
  return (
    <DocumentLink className="brand" href="/" aria-label="Boardroom home">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      Boardroom
    </DocumentLink>
  );
}
