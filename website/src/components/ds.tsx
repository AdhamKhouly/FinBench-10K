/* Design-system primitives. Usage rules: DESIGN_SYSTEM.md. All server components. */
import type { CSSProperties, ElementType, ReactNode } from 'react';

type Surface = { as?: ElementType; id?: string; className?: string; children: ReactNode; style?: CSSProperties } & Record<string, unknown>;

/** Light surface: explanation, reading, tables. Sets the paper tokens for everything inside. */
export function Paper({ as: Tag = 'section', className = '', children, ...rest }: Surface) {
  return <Tag className={`paper ${className}`} {...rest}>{children}</Tag>;
}
/** Dark surface: the cinematic stages. Sets the night tokens for everything inside. */
export function Night({ as: Tag = 'section', className = '', children, ...rest }: Surface) {
  return <Tag className={`night ${className}`} {...rest}>{children}</Tag>;
}

/** Section marker, for example "02 / The problem". Use the number only when the page is a sequence. */
export function Label({ n, children, className = '', as: Tag = 'p' }: { n?: string; children: ReactNode; className?: string; as?: ElementType }) {
  return (
    <Tag className={`label ${className}`}>
      {n ? <><b>{n}</b><span aria-hidden="true"> / </span></> : null}
      {children}
    </Tag>
  );
}

export function Rule({ strong = false, double = false, className = '' }: { strong?: boolean; double?: boolean; className?: string }) {
  return <hr className={`${double ? 'hair-double' : strong ? 'hair-strong' : 'hair'} ${className}`} />;
}

/** The two badges that carry meaning. */
export function Chip({ kind, className = '' }: { kind: 'measured' | 'illustration'; className?: string }) {
  return <span className={`chip ${kind === 'measured' ? 'chip-measured' : 'chip-illustration'} ${className}`}>{kind === 'measured' ? 'Measured' : 'Illustration'}</span>;
}

/** A figure set large in the display serif, with what it means underneath. */
export function BigNumeral({ value, label, note, size = 'l', tone, className = '', testId }: { value: ReactNode; label: ReactNode; note?: ReactNode; size?: 'l' | 'xl'; tone?: 'good' | 'bad' | 'signal'; className?: string; testId?: string }) {
  const color = tone === 'good' ? 'text-good' : tone === 'bad' ? 'text-bad' : tone === 'signal' ? 'text-signal' : '';
  return (
    <div className={className}>
      <p className={`numeral ${size === 'xl' ? 'numeral-xl' : 'numeral-l'} ${color}`} data-testid={testId}>{value}</p>
      <p className="mt-3 text-[0.95rem] font-medium text-fg">{label}</p>
      {note ? <p className="small mt-1">{note}</p> : null}
    </div>
  );
}

/** A figure with a caption underneath: photographs, charts, excerpts. */
export function Figure({ children, caption, kind, className = '' }: { children: ReactNode; caption?: ReactNode; kind?: 'measured' | 'illustration'; className?: string }) {
  return (
    <figure className={className}>
      {children}
      {caption || kind ? (
        <figcaption className="caption flex flex-wrap items-center gap-x-3 gap-y-1">
          {kind ? <Chip kind={kind} /> : null}
          {caption ? <span>{caption}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

/** Text link with a rule that lengthens on hover: "go and look". */
export function Go({ href, children, className = '' }: { href: string; children: ReactNode; className?: string }) {
  // Internal links only; next/link is not needed for a static export to prefetch these.
  return <a href={href} className={`go ${className}`}>{children}</a>;
}
