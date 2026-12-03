import Image from "next/image";

export function Illustration({ src, alt, size, eager }: { src?: string; alt: string; size: number; eager?: boolean }) {
  if (!src) return null;
  return (
    <Image
      className="illustration"
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading={eager ? "eager" : "lazy"}
      unoptimized
    />
  );
}
