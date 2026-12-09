'use client';
import { useEffect, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { APP } from '@/app.config';
import '@/app/landing.css';

const L = APP.landing;
const delay = (d: string) => ({ ['--d' as string]: d }) as CSSProperties;

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d="M4 10h10.2M10.4 5.6 15.2 10l-4.8 4.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Full-viewport landing hero for `/`. Copy comes from APP.landing and APP.agent; the shell is skipped on this route. */
export function Landing() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="lp">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {/* Inter is only needed on this page, so it is loaded here rather than in the root layout. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" precedence="default" />

      <div className="lp-bg" aria-hidden="true">
        <video className="lp-bg-video" autoPlay muted loop playsInline>
          <source src={L.video} type="video/mp4" />
        </video>
      </div>

      <header className="lp-nav">
        <nav className="lp-nav__links" aria-label="Primary">
          {L.navLinks.map((n, i) => (
            <Link key={n.href} href={n.href} style={delay(['.02s', '.08s', '.14s', '.2s'][i] ?? '.2s')}>{n.label}</Link>
          ))}
        </nav>

        <Link className="lp-logo" href="/" aria-label={APP.name}>
          <svg viewBox="0 0 42 34" aria-hidden="true" focusable="false">
            <polygon points="12,0 30,0 33.2,3.2 15.2,3.2" />
            <polygon points="14.6,5.6 32.6,5.6 35.8,8.8 17.8,8.8" />
            <polygon points="17.2,11.2 35.2,11.2 38.4,14.4 20.4,14.4" />
            <polygon points="3.2,16.8 21.2,16.8 24.4,20 6.4,20" />
            <polygon points="5.8,22.4 23.8,22.4 27,25.6 9,25.6" />
            <polygon points="8.4,28 26.4,28 29.6,31.2 11.6,31.2" />
          </svg>
        </Link>

        <Link className="lp-btn lp-btn--nav lp-wipe-right" href="/how-it-works">
          <span className="lp-btn__label">{L.navCta}</span>
          <span className="lp-btn__icon"><Arrow /></span>
        </Link>

        <button
          type="button"
          className="lp-burger"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="lp-mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <span /><span /><span />
        </button>
      </header>

      <div className="lp-mobile-menu" id="lp-mobile-menu" hidden={!open}>
        {L.navLinks.map((n) => (
          <Link key={n.href} href={n.href} onClick={() => setOpen(false)}>{n.label}</Link>
        ))}
        <Link className="lp-btn lp-btn--nav" href="/how-it-works" onClick={() => setOpen(false)}>
          <span className="lp-btn__label">{L.navCta}</span>
          <span className="lp-btn__icon"><Arrow /></span>
        </Link>
      </div>

      <main className="lp-hero" id="main">
        <p className="lp-badge lp-wipe" style={delay('.18s')}>
          <span className="lp-badge__box" aria-hidden="true" />
          {L.badge}
        </p>

        <h1 className="lp-headline">
          <span className="lp-mask"><span className="lp-rise" style={delay('.26s')}>{L.line1}</span></span>
          <span className="lp-mask">
            <span className="lp-rise lp-line" style={delay('.4s')}>
              <span className="lp-muted">{L.muted}</span>{' '}
              <span className="lp-accent" data-text={L.accent}>{L.accent}</span>
            </span>
          </span>
        </h1>

        <div className="lp-actions">
          <Link className="lp-btn lp-btn--light lp-wipe" href="/overview?tour=1" style={delay('.56s')}>
            <span className="lp-btn__label">▶ {L.primaryCta}</span>
            <span className="lp-btn__icon"><Arrow /></span>
          </Link>
          <Link className="lp-btn lp-btn--ghost lp-wipe" href="/leads" style={delay('.66s')}>
            <span className="lp-btn__label">{L.secondaryCta}</span>
          </Link>
        </div>
      </main>

      <p className="lp-lede"><span className="lp-lede__rise" style={delay('.78s')}>{APP.agent}</span></p>
    </div>
  );
}
export default Landing;
