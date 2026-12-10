import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import heroGrain from '@/assets/hero-grain.png';
import logoCream from '@/assets/logo-cream.svg';
import './TrailHero.css';
import { mountTrailScene } from './TrailHeroScene';

const LEAVE_MS = 320;

/** 未登录访客的首屏，按 design/trail-preview/hero-kandinsky.html 1:1 复刻。 */
export function TrailHero() {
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
              <h1>
                Hustorbit
                <span className="lede-cn">把比赛、课程、学业放在同一个轨道上</span>
              </h1>

              <div className="lede-body">
                <p>填学院、年级、兴趣三项，一站式获取比赛报名最新信息、各类课程对加权分数的影响、向着你的目标充满活力地前进。</p>
                <Link className="cta" to="/auth" onClick={start}>
                  <span>注册我的星球</span>
                  <span className="arrow" />
                </Link>
              </div>

              <div className="bottom">
                <div>
                  <b>01 · 比赛</b>
                  <span className="k">有哪些适合你</span>
                </div>
                <div>
                  <b>02 · 课程</b>
                  <span className="k">哪门拉动加权</span>
                </div>
                <div>
                  <b>03 · 学业</b>
                  <span className="k">离目标差多少</span>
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
