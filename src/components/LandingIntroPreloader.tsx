'use client';

import { useEffect, useId, useState } from 'react';
import { Montserrat } from 'next/font/google';
import styles from './LandingIntroPreloader.module.css';

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['800', '900'],
  display: 'swap',
});

const STAR_PATH =
  'M12 2.4l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.28l-5.84 3.08 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z';

/**
 * Full-screen light-themed brand intro animation shown before the landing page reveals.
 */
export function LandingIntroPreloader() {
  const uid = useId().replace(/:/g, '');
  const bizMaskId = `bizSlideMask-${uid}`;
  const reviewsMaskId = `reviewsShimmerMask-${uid}`;
  const glossGradId = `glossGrad-${uid}`;
  const yellowDepthId = `yellowDepth-${uid}`;
  const [dismissed, setDismissed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [storyVisible, setStoryVisible] = useState(false);
  const [filledStars, setFilledStars] = useState(0);
  const [statusLabel, setStatusLabel] = useState('AI Reviewing...');
  const [statusDotColor, setStatusDotColor] = useState('#EDD600');
  const [statusFading, setStatusFading] = useState(false);
  const [progressPct, setProgressPct] = useState(0);

  useEffect(() => {
    // Allow direct deep-links like /#pricing or /#demo to land immediately on target section.
    if (window.location.hash) {
      setDismissed(true);
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timers: ReturnType<typeof setTimeout>[] = [];
    let rafId = 0;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      setStoryVisible(true);
      setFilledStars(5);
      setProgressPct(100);
      timers.push(setTimeout(() => setExiting(true), 350));
      timers.push(
        setTimeout(() => {
          document.body.style.overflow = previousOverflow;
          setDismissed(true);
        }, 700)
      );
      return () => {
        timers.forEach(clearTimeout);
        document.body.style.overflow = previousOverflow;
      };
    }

    const barDurationMs = 2650;
    const startMs = performance.now();
    const tick = (now: number) => {
      const pct = Math.min(100, ((now - startMs) / barDurationMs) * 100);
      setProgressPct(pct);
      if (pct < 100) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const scheduleStatus = (atMs: number, nextText: string, nextColor: string) => {
      timers.push(
        setTimeout(() => {
          setStatusFading(true);
          timers.push(
            setTimeout(() => {
              setStatusLabel(nextText);
              setStatusDotColor(nextColor);
              setStatusFading(false);
            }, 110)
          );
        }, atMs)
      );
    };

    timers.push(setTimeout(() => setStoryVisible(true), 1500));

    for (let i = 0; i < 5; i += 1) {
      timers.push(setTimeout(() => setFilledStars(i + 1), 1560 + i * 110));
    }

    scheduleStatus(1900, '1–3★ → WhatsApp', '#25D366');
    scheduleStatus(2350, '4–5★ → Google Reviews', '#4285F4');

    timers.push(
      setTimeout(() => {
        setProgressPct(100);
        setExiting(true);
      }, 2750)
    );

    timers.push(
      setTimeout(() => {
        document.body.style.overflow = previousOverflow;
        setDismissed(true);
      }, 3450)
    );

    return () => {
      timers.forEach(clearTimeout);
      if (rafId) cancelAnimationFrame(rafId);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  if (dismissed) return null;

  const wordmarkStyle = { fontFamily: montserrat.style.fontFamily };

  return (
    <div
      id="bizreviews-preloader"
      className={`${styles.preloader} ${exiting ? styles.exiting : ''}`}
      role="status"
      aria-label="Loading BizReviews"
    >
      <div className={styles.ambientGlow} aria-hidden="true" />

      <div className={styles.logoStage}>
        <div className={styles.logoSvgWrap}>
          <svg
            className={styles.logoSvg}
            viewBox="0 0 688 136"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="BizReviews Logo"
          >
            <defs>
              <clipPath id={bizMaskId}>
                <rect x="102" y="0" width="210" height="136" />
              </clipPath>
              <clipPath id={reviewsMaskId}>
                <rect x="258" y="16" width="424" height="106" />
              </clipPath>
              <linearGradient id={glossGradId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
              <filter id={yellowDepthId} x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow
                  dx="0"
                  dy="2"
                  stdDeviation="2.2"
                  floodColor="#1C1B18"
                  floodOpacity="0.18"
                />
              </filter>
            </defs>

            {/* Stage 1: 3 rising bar chart columns */}
            <g>
              <polygon
                className={`${styles.barCol} ${styles.bar1}`}
                fill="#1C1B18"
                points="18,112 18,68 38,54 38,112"
              />
              <polygon
                className={`${styles.barCol} ${styles.bar2}`}
                fill="#1C1B18"
                points="45,112 45,50 65,61 65,112"
              />
              <polygon
                className={`${styles.barCol} ${styles.bar3}`}
                fill="#1C1B18"
                points="72,112 72,56 94,38 94,112"
              />
            </g>

            {/* Stage 2: Yellow growth arrow & sparkle particles */}
            <g filter={`url(#${yellowDepthId})`}>
              <path
                className={styles.arrowPath}
                d="M 12 64 L 44 39 L 65 50 L 96 22"
                stroke="#D4BE00"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                opacity="0.55"
              />
              <path
                className={styles.arrowPath}
                d="M 12 64 L 44 39 L 65 50 L 96 22"
                stroke="#EDD600"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <polygon
                className={styles.arrowHead}
                points="86,18 106,13 98,33"
                fill="#EDD600"
                stroke="#D4BE00"
                strokeWidth="1"
                strokeLinejoin="round"
              />
              <circle
                className={`${styles.sparkle} ${styles.sparkle1}`}
                cx="101"
                cy="16"
                r="2.6"
                fill="#EDD600"
              />
              <circle
                className={`${styles.sparkle} ${styles.sparkle2}`}
                cx="101"
                cy="16"
                r="2.2"
                fill="#EDD600"
              />
              <circle
                className={`${styles.sparkle} ${styles.sparkle3}`}
                cx="101"
                cy="16"
                r="2"
                fill="#EDD600"
              />
              <circle
                className={`${styles.sparkle} ${styles.sparkle4}`}
                cx="101"
                cy="16"
                r="2.4"
                fill="#F5DE4B"
              />
            </g>

            {/* Stage 3A: "BIZ" masked slide-out */}
            <g clipPath={`url(#${bizMaskId})`}>
              <g className={styles.wordBiz}>
                <text
                  x="104"
                  y="111"
                  fontWeight="900"
                  fontSize="90"
                  letterSpacing="-2.5"
                  fill="#1C1B18"
                  style={wordmarkStyle}
                >
                  BIZ
                </text>
              </g>
            </g>

            {/* Stage 3B: "REVIEWS" letter-by-letter reveal */}
            <g fontWeight="900" fontSize="90" style={wordmarkStyle}>
              {[
                { x: 260, char: 'R', cls: styles.rev1 },
                { x: 322, char: 'E', cls: styles.rev2 },
                { x: 378, char: 'V', cls: styles.rev3 },
                { x: 441, char: 'I', cls: styles.rev4 },
                { x: 470, char: 'E', cls: styles.rev5 },
                { x: 525, char: 'W', cls: styles.rev6 },
                { x: 615, char: 'S', cls: styles.rev7 },
              ].map((item) => (
                <text
                  key={`${item.char}-${item.x}`}
                  x={item.x}
                  y="111"
                  className={`${styles.revLetter} ${item.cls}`}
                  fill="#EDD600"
                  stroke="#D4BE00"
                  strokeWidth="1"
                  paintOrder="stroke fill"
                >
                  {item.char}
                </text>
              ))}
            </g>

            {/* Glossy light shimmer sweep across "REVIEWS" */}
            <g clipPath={`url(#${reviewsMaskId})`} pointerEvents="none">
              <polygon
                className={styles.shimmerStrip}
                points="260,0 324,0 280,136 216,136"
                fill={`url(#${glossGradId})`}
              />
            </g>
          </svg>
        </div>

        {/* Stage 4: 5-star pulse row & routing status pill */}
        <div className={`${styles.microStory} ${storyVisible ? styles.microStoryVisible : ''}`}>
          <div className={styles.starsRow} aria-hidden="true">
            {[0, 1, 2, 3, 4].map((index) => (
              <svg
                key={index}
                className={`${styles.loaderStar} ${index < filledStars ? styles.loaderStarFilled : ''}`}
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d={STAR_PATH} />
              </svg>
            ))}
          </div>

          <div className={styles.statusPill}>
            <span
              className={styles.statusDot}
              style={{
                backgroundColor: statusDotColor,
                boxShadow: `0 0 8px ${statusDotColor}`,
              }}
            />
            <span
              className={styles.statusText}
              style={{
                opacity: statusFading ? 0 : 1,
                transform: statusFading ? 'translateY(3px)' : 'translateY(0)',
              }}
            >
              {statusLabel}
            </span>
          </div>
        </div>

        {/* Stage 5: Progress bar */}
        <div className={styles.progressTrack} aria-hidden="true">
          <div className={styles.progressFill} style={{ width: `${progressPct.toFixed(1)}%` }} />
        </div>
      </div>
    </div>
  );
}
