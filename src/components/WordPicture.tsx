import pictures from "../data/word-pictures.json";

const byWord: Readonly<Record<string, readonly string[]>> = pictures;
export const hasPicture = (wordId: string) => wordId in byWord;

/** One drawing from public/pictures. Decorative: the words beside it always say the same thing. */
export function Picture({ name, size }: { name: string; size: number }) {
  return <img src={`/pictures/${name}.svg`} alt="" width={size} height={size} loading="lazy" draggable={false} />;
}

/** One to three drawings that hint at the meaning. Words the learner added, and introduced meanings, have none. */
export function WordPicture({ id, size = 40 }: { id: string; size?: number }) {
  const names = byWord[id];
  if (!names) return null;
  return (
    <span className="word-picture" aria-hidden="true">
      {names.map((name, index) => (
        <Picture key={index} name={name} size={size} />
      ))}
    </span>
  );
}
