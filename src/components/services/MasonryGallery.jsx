import { useEffect, useRef, useState } from 'react';

function PlayBadge({ isPlaying }) {
  return (
    <span
      className={`service-masonry-play-badge ${isPlaying ? 'is-video-playing' : ''}`.trim()}
      aria-hidden='true'
    >
      <svg width='12' height='12' viewBox='0 0 12 12' fill='currentColor'>
        <path d='M3 2.2v7.6c0 .5.55.8.98.54l6.2-3.8a.63.63 0 0 0 0-1.08l-6.2-3.8A.63.63 0 0 0 3 2.2z' />
      </svg>
    </span>
  );
}

function MasonryVideo({ item, isPlaying }) {
  const videoRef = useRef(null);
  const [shouldLoad, setShouldLoad] = useState(!item.poster);
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    if (isPlaying && !shouldLoad) {
      setShouldLoad(true);
    }
  }, [isPlaying, shouldLoad]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !shouldLoad || hasError) return;

    if (isPlaying) {
      void video.play().catch(() => {});
    } else {
      video.pause();
      video.currentTime = 0;
      setIsReady(false);
    }
  }, [isPlaying, shouldLoad, hasError]);

  const showVideoFrame = isPlaying && isReady && !hasError;

  return (
    <>
      {shouldLoad && !hasError ? (
        <video
          ref={videoRef}
          src={item.src}
          muted
          loop
          playsInline
          preload={item.poster ? 'none' : 'metadata'}
          aria-label={item.alt}
          onPlaying={() => setIsReady(true)}
          onError={() => setHasError(true)}
          className={`service-masonry-image service-masonry-video-layer ${item.imageClass || ''}`.trim()}
        />
      ) : null}

      {item.poster ? (
        <>
          <img
            src={item.poster}
            alt={item.alt}
            className={`service-masonry-image service-masonry-poster-layer ${
              showVideoFrame ? 'is-video-playing' : ''
            } ${item.imageClass || ''}`.trim()}
          />
          <PlayBadge isPlaying={showVideoFrame} />
        </>
      ) : null}
    </>
  );
}

export default function MasonryGallery({ id, title, copy, images }) {
  const [isTouchDevice, setIsTouchDevice] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(hover: none), (pointer: coarse)').matches
      : false
  );
  const [hoveredSrc, setHoveredSrc] = useState(null);
  const [activeMobileSrc, setActiveMobileSrc] = useState(null);
  const videoCardRefs = useRef(new Map());

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia('(hover: none), (pointer: coarse)');
    const updateMode = () => setIsTouchDevice(mediaQuery.matches);
    updateMode();

    mediaQuery.addEventListener('change', updateMode);
    return () => mediaQuery.removeEventListener('change', updateMode);
  }, []);

  useEffect(() => {
    if (!isTouchDevice) {
      setActiveMobileSrc(null);
      return undefined;
    }

    let rafId = 0;

    const pickCenteredVideo = () => {
      rafId = 0;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const viewportCenter = vh / 2;
      let bestSrc = null;
      let bestDistance = Infinity;

      videoCardRefs.current.forEach((el, src) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const visibleHeight = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
        if (visibleHeight <= 0 || rect.height <= 0 || visibleHeight / rect.height < 0.35) {
          return;
        }

        const distance = Math.abs(rect.top + rect.height / 2 - viewportCenter);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestSrc = src;
        }
      });

      setActiveMobileSrc((prev) => (prev === bestSrc ? prev : bestSrc));
    };

    const schedulePick = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(pickCenteredVideo);
      }
    };

    const observer = new IntersectionObserver(schedulePick, {
      threshold: [0, 0.35, 0.65, 1],
    });

    videoCardRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    window.addEventListener('scroll', schedulePick, { passive: true });
    window.addEventListener('resize', schedulePick, { passive: true });
    schedulePick();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', schedulePick);
      window.removeEventListener('resize', schedulePick);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isTouchDevice, images]);

  const setVideoCardRef = (src) => (node) => {
    if (node) {
      videoCardRefs.current.set(src, node);
    } else {
      videoCardRefs.current.delete(src);
    }
  };

  return (
    <section id={id || 'product-photography-gallery'} className='service-page-section service-gallery'>
      <div className='service-page-heading'>
        <p className='service-page-eyebrow'>Selected Frames</p>
        <h2>{title}</h2>
        <p>{copy}</p>
      </div>

      <div className='service-masonry-grid'>
        {images.map((image) => {
          const isVideo = image.type === 'video';
          const isPlaying = isVideo
            ? isTouchDevice
              ? activeMobileSrc === image.src
              : hoveredSrc === image.src
            : false;

          return (
            <figure
              key={image.src}
              ref={isVideo ? setVideoCardRef(image.src) : undefined}
              className={`service-masonry-card ${image.sizeClass || ''}`.trim()}
              onMouseEnter={isVideo && !isTouchDevice ? () => setHoveredSrc(image.src) : undefined}
              onMouseLeave={
                isVideo && !isTouchDevice
                  ? () => setHoveredSrc((prev) => (prev === image.src ? null : prev))
                  : undefined
              }
            >
              <div className={`service-masonry-media ${image.ratioClass || ''}`.trim()}>
                {isVideo ? (
                  <MasonryVideo item={image} isPlaying={isPlaying} />
                ) : (
                  <img
                    src={image.src}
                    alt={image.alt}
                    className={`service-masonry-image ${image.imageClass || ''}`.trim()}
                  />
                )}
              </div>
              <figcaption>{image.caption}</figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
