/** Section heading. Takes one string so the reveal can split it into words safely. */
export function Heading({ children, note, id }: { children: string; note?: string; id?: string }) {
  return (
    <header className="ev-head">
      <h2 id={id} data-headline>
        {children}
      </h2>
      {note && <p>{note}</p>}
    </header>
  );
}
