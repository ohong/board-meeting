import type { ComponentProps } from 'react';

type DocumentLinkProps = Pick<
  ComponentProps<'a'>,
  'aria-label' | 'children' | 'className'
> & {
  href: '/' | '/board' | '/board?sample=pricing' | `/board?adviser=${string}`;
};

// Vinext's production Link intercepts clicks after hydration but fails to
// navigate. Let the browser load these pages and manage their history.
export function DocumentLink({ href, children, ...props }: DocumentLinkProps) {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
