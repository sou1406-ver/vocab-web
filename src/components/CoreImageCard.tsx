import { CoreImage } from "./CoreImage";

/* The picture that every meaning of a root, prefix, particle or core word comes back to. */
export function CoreImageCard({
  id,
  text,
  headingId,
  detail,
}: {
  id: string;
  text: string;
  headingId?: string;
  detail?: string;
}) {
  const sentence = text.charAt(0).toUpperCase() + text.slice(1);
  return (
    <div className="core-card">
      <CoreImage id={id} />
      <div>
        {headingId ? <h2 id={headingId}>Hình ảnh cốt lõi</h2> : <strong>Hình ảnh cốt lõi</strong>}
        <p>{sentence}</p>
        {detail && <p className="core-card-detail">{detail}</p>}
      </div>
    </div>
  );
}
