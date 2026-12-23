import { Landing } from "@/components/home/landing";
import { ProgressStrip } from "@/components/home/progress-strip";

/**
 * The landing page: the name, one line, one way in. Everything else lives on
 * its own page and is reached from the menu.
 */
export default function HomePage() {
  return (
    <>
      {/* The hero picture is the first thing he sees, so its bytes start
          before anything else on this page asks for them: same srcset and
          same sizes the <img> uses, so the preload is the file it picks. */}
      <link
        rel="preload"
        as="image"
        href="/brand/ofoq-art-1080.webp"
        imageSrcSet="/brand/ofoq-art-480.webp 480w, /brand/ofoq-art-760.webp 760w, /brand/ofoq-art-1080.webp 1080w"
        imageSizes="(max-width: 640px) 92vw, 540px"
        fetchPriority="high"
      />
      <Landing />
      <ProgressStrip />
    </>
  );
}
