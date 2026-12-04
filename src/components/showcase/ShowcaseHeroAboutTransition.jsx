import { useEffect, useRef, useState } from 'react';
import ShowcaseClients from './ShowcaseClients';
import ShowcaseHero from './ShowcaseHero';
import { showcaseAssets } from './showcaseContent';

const SCRUB_FRAME_COUNT = 10;
const SCRUB_FORWARD_LERP = 0.36;
const SCRUB_REVERSE_LERP = 0.42;

const clamp01 = (value) => Math.min(1, Math.max(0, value));

export default function ShowcaseHeroAboutTransition() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  );
  const flowRef = useRef(null);
  const scrubSpacerRef = useRef(null);
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const heroLayerRef = useRef(null);
  const aboutLayerRef = useRef(null);
  const framesRef = useRef([]);
  const [framesReady, setFramesReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setPrefersReducedMotion(mediaQuery.matches);
    onChange();

    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, []);

  // Silently pre-extract frames in the background so initial page load never plays the video visibly.
  useEffect(() => {
    if (prefersReducedMotion) return undefined;

    const video = videoRef.current;
    if (!video) return undefined;

    let cancelled = false;
    const extracted = [];

    const disposeFrames = (list) => {
      list.forEach((frame) => {
        if (frame && typeof frame.close === 'function') {
          frame.close();
        }
      });
    };

    const waitForEvent = (target, eventName, timeoutMs = 1500) =>
      new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          target.removeEventListener(eventName, finish);
          window.clearTimeout(timerId);
          resolve();
        };
        const timerId = window.setTimeout(finish, timeoutMs);
        target.addEventListener(eventName, finish, { once: true });
      });

    const extractFrames = async () => {
      if (video.readyState < 2) {
        await waitForEvent(video, 'loadeddata', 5000);
      }
      if (cancelled || !Number.isFinite(video.duration) || video.duration <= 0) return;

      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      const canvas = canvasRef.current;
      if (canvas && (canvas.width !== width || canvas.height !== height)) {
        canvas.width = width;
        canvas.height = height;
      }

      const canBitmap = typeof window.createImageBitmap === 'function';
      const maxTime = Math.max(0, video.duration - 0.001);

      for (let i = 0; i < SCRUB_FRAME_COUNT; i += 1) {
        if (cancelled) {
          disposeFrames(extracted);
          return;
        }

        const targetTime = (i / (SCRUB_FRAME_COUNT - 1)) * maxTime;
        if (Math.abs(video.currentTime - targetTime) > 0.002) {
          video.currentTime = targetTime;
          await waitForEvent(video, 'seeked', 800);
        }

        if (cancelled) {
          disposeFrames(extracted);
          return;
        }

        if (canBitmap) {
          const bitmap = await window.createImageBitmap(video);
          extracted.push(bitmap);
        } else {
          const offscreen = document.createElement('canvas');
          offscreen.width = width;
          offscreen.height = height;
          const offCtx = offscreen.getContext('2d');
          if (offCtx) offCtx.drawImage(video, 0, 0, width, height);
          extracted.push(offscreen);
        }
      }

      if (cancelled) {
        disposeFrames(extracted);
        return;
      }

      framesRef.current = extracted;
      setFramesReady(true);
    };

    void extractFrames();

    return () => {
      cancelled = true;
      disposeFrames(framesRef.current);
      framesRef.current = [];
      setFramesReady(false);
    };
  }, [prefersReducedMotion]);

  // Scrub crisp video frames directly with scroll (forward & reverse) with Hero/About bookends.
  useEffect(() => {
    if (prefersReducedMotion) return undefined;

    let rafId = 0;
    let targetProgress = 0;
    let displayProgress = 0;
    let lastDrawnIndex = -1;

    const getScrollProgress = () => {
      const flowEl = flowRef.current;
      const spacerEl = scrubSpacerRef.current;
      if (!flowEl || !spacerEl) return 0;

      const aboutEl = flowEl.querySelector('#about');
      const travel = aboutEl ? aboutEl.offsetTop : spacerEl.offsetHeight + window.innerHeight;
      if (travel <= 0) return 0;

      const rect = flowEl.getBoundingClientRect();
      return clamp01(-rect.top / travel);
    };

    const renderFrame = (progress) => {
      const showHero = progress <= 0.005 || !framesReady;
      const showAbout = framesReady && progress >= 0.94;

      if (heroLayerRef.current) {
        heroLayerRef.current.style.opacity = showHero ? '1' : '0';
      }
      if (aboutLayerRef.current) {
        aboutLayerRef.current.style.opacity = showAbout ? '1' : '0';
      }

      const frames = framesRef.current;
      const canvas = canvasRef.current;
      if (framesReady && frames.length > 0 && canvas) {
        const frameIndex = Math.min(
          frames.length - 1,
          Math.max(0, Math.round(progress * (frames.length - 1)))
        );
        if (frameIndex !== lastDrawnIndex) {
          const ctx = canvas.getContext('2d');
          const frame = frames[frameIndex];
          if (ctx && frame) {
            ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
            lastDrawnIndex = frameIndex;
          }
        }
      }
    };

    const tick = () => {
      rafId = 0;
      const diff = targetProgress - displayProgress;
      if (Math.abs(diff) <= 0.001) {
        displayProgress = targetProgress;
        renderFrame(displayProgress);
        return;
      }

      const lerp = diff < 0 ? SCRUB_REVERSE_LERP : SCRUB_FORWARD_LERP;
      displayProgress += diff * lerp;
      renderFrame(displayProgress);
      rafId = window.requestAnimationFrame(tick);
    };

    const onScrollOrResize = () => {
      targetProgress = getScrollProgress();
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    targetProgress = getScrollProgress();
    displayProgress = targetProgress;
    renderFrame(displayProgress);

    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [framesReady, prefersReducedMotion]);

  if (prefersReducedMotion) {
    return (
      <>
        <ShowcaseHero />
        <ShowcaseClients />
      </>
    );
  }

  return (
    <div ref={flowRef} className='showcase-hero-about-flow'>
      <div className='showcase-scroll-backdrop' aria-hidden='true'>
        <video
          ref={videoRef}
          src={showcaseAssets.heroAboutTransitionVideo}
          muted
          playsInline
          preload='auto'
          className='showcase-scroll-video-extractor'
        />
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          className={`showcase-scroll-canvas-layer ${framesReady ? 'is-visible' : ''}`.trim()}
        />
        <img
          ref={heroLayerRef}
          src={showcaseAssets.firstImage}
          alt='Product photography service visual'
          className='showcase-scroll-bookend-image is-hero-bookend'
        />
        <img
          ref={aboutLayerRef}
          src={showcaseAssets.auraStudioBg}
          alt=''
          className='showcase-scroll-bookend-image is-about-bookend'
        />
      </div>

      <div className='showcase-scroll-track'>
        <section
          id='home'
          className='showcase-product-shell showcase-anchor-section showcase-scroll-home-anchor'
          aria-label='Aura 360 Studio Hero'
        />
        <div ref={scrubSpacerRef} className='showcase-scroll-scrub-spacer' aria-hidden='true' />
        <ShowcaseClients />
      </div>
    </div>
  );
}
