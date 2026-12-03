import Image from "next/image";

export function Illustration({ src, alt, size }: { src?: string; alt: string; size: number }) {
  if (!src) return null;
  return <Image className="illustration" src={src} alt={alt} width={size} height={size} unoptimized />;
}
