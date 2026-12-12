import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import heroGrain from '@/assets/hero-grain.png';
import logoCream from '@/assets/logo-cream.svg';
import './LandingHero.css';
import { mountTrailScene } from './LandingHeroScene';

const LEAVE_MS = 320;

/** 未登录访客的首屏，按 design/trail-preview/hero-kandinsky.html 1:1 复刻。 */
export function LandingHero() {
  const hostRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const leaveTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!hostRef.current) return;
    return mountTrailScene(hostRef.current);
  }, []);

  useEffect(
    () => () => {
      if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    },
    [],
  );

  const start = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (leaving) return;
    setLeaving(true);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigate('/auth');
      return;
    }

    leaveTimer.current = window.setTimeout(() => navigate('/auth'), LEAVE_MS);
  };

  return (
    <section
      className="trail-hero"
      data-intro="true"
      data-leaving={leaving ? 'true' : undefined}
      style={
        {
          '--hero-grain': `url(${heroGrain})`,
        } as CSSProperties
      }
    >
      <div className="hero">
        <div className="backdrop">
          <div className="ground" />
          <div className="film" />
        </div>
        <div ref={hostRef} className="scene-host" />
        <div className="weave" />

        <div className="grid">
          <div className="top">
            <span className="brand-lockup">
              <img className="brand-mark" src={logoCream} alt="Hustorbit" />
            </span>
            <span className="rule" />
            <span className="author">Terrified of Logic</span>
          </div>

          <div className="mid">
            <div className="lede">
              <h1><span className="wordmark-h">H</span>ustorbit</h1>

              <div className="lede-body">
                <div className="lede-actions">
                  <a className="cta cta-secondary" href="#blocks" onClick={(event) => {
                    event.preventDefault();
                    document.getElementById('blocks')?.scrollIntoView({
                      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                      block: 'start',
                    });
                  }}>
                    <span>查看介绍</span>
                  </a>
                  <Link className="cta" to="/auth" onClick={start}>
                    <span>开始</span>
                    <span className="arrow" />
                  </Link>
                </div>
              </div>

              <div className="bottom">
                <div>
                  <b>课程</b>
                  <span className="k">哪门拉动加权</span>
                </div>
                <div>
                  <b>学业</b>
                  <span className="k">离目标差多少</span>
                </div>
                <div>
                  <b>比赛</b>
                  <span className="k">有哪些适合你</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="hero-curtain" aria-hidden />
    </section>
  );
}
