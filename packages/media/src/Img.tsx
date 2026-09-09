import { useEffect, type CSSProperties, type ImgHTMLAttributes } from "react";
import { continueRender, delayRender } from "@levi-putna/storyboard-core";

/**
 * Image that blocks frame capture until loaded and decoded.
 */
export function Img({
  src,
  style,
  className,
  alt = "",
  ...rest
}: {
  src: string;
  style?: CSSProperties;
  className?: string;
  alt?: string;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt">) {
  useEffect(() => {
    const handle = delayRender(`Img:${src}`);
    let cancelled = false;
    const img = new Image();
    img.onload = async () => {
      try {
        if (img.decode) await img.decode();
      } catch {
        // decode may fail on some formats; still continue
      }
      if (!cancelled) continueRender(handle);
    };
    img.onerror = () => {
      if (!cancelled) continueRender(handle);
    };
    img.src = src;
    return () => {
      cancelled = true;
      continueRender(handle);
    };
  }, [src]);

  return <img src={src} alt={alt} style={style} className={className} {...rest} />;
}
