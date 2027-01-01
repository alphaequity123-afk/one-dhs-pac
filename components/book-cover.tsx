export const clubPath = "/one-dsd/amplify/book-club";

// The shelf uses text and an original cloth binding for each title.
export function BookCover({book}: {book: {title: string; by: string; tone: string}}) {
  return <div className={"book-cloth cloth-" + book.tone}>
    <h3 className="cloth-name">{book.title}</h3>
    <span className="cloth-design" aria-hidden="true"/>
    <span className="cloth-by">{book.by}</span>
  </div>;
}
