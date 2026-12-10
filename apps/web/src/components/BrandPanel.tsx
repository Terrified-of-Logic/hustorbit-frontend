import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Logo } from '@/components/Logo';
import { Planet } from '@/components/cosmos/Planet';
import { Satellite } from '@/components/cosmos/Satellite';
import type { PlanetStyle } from '@/components/cosmos/planet-look';

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * 登录 / 注册 / 画像页左侧：一颗随昵称实时生成的星球。
 * born 为 true 时淡出，让位给全屏的“星球诞生”动画。
 */
export function BrandPanel({
  seed = '',
  title = '在 Hustorbit 拥有一颗星球',
  caption = '比赛、课程、学业是绕着你运行的三条轨道',
  born = false,
  withSatellite = false,
  planetStyle,
  step,
}: {
  seed?: string;
  planetStyle?: PlanetStyle;
  /** 注册步骤：0 命名、1 塑造、2 星语、3 点亮。塑造时星球放大便于看清。 */
  step?: number;
  title?: string;
  caption?: string;
  born?: boolean;
  withSatellite?: boolean;
}) {
  const reduce = useReducedMotion();
  const name = seed.trim();

  return (
    <div className="relative hidden overflow-hidden border-r border-line p-12 lg:flex lg:flex-col lg:justify-between">
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE }}
        className="relative z-10"
      >
        <Logo />
      </motion.div>

      <div className="relative z-10 flex flex-1 items-center justify-center">
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.8 }}
          animate={{ opacity: born ? 0 : 1, scale: step === 1 ? 1.18 : step !== undefined && step >= 2 ? 1.06 : 1 }}
          transition={{ duration: 0.8, ease: EASE }}
          className="relative"
        >
          <motion.div
            animate={reduce ? undefined : { y: [0, -10, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Planet size={260} seed={seed} style={planetStyle} />
          </motion.div>
          {withSatellite ? (
            <motion.div
              className="absolute -top-6 -right-10"
              initial={reduce ? false : { opacity: 0, x: 40, y: -30 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              transition={{ duration: 1, delay: 0.3, ease: EASE }}
            >
              <Satellite size={44} />
            </motion.div>
          ) : null}
        </motion.div>
      </div>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.15, ease: EASE }}
        className="relative z-10 max-w-md space-y-3"
      >
        <div className="kicker text-brand-deep">HUSTORBIT / PLANET</div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.h2
            key={name || title}
            initial={reduce ? false : { opacity: 0, y: 8, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={reduce ? undefined : { opacity: 0, y: -8, filter: 'blur(6px)' }}
            transition={{ duration: 0.28, ease: EASE }}
            className="h2"
          >
            {name ? `星球「${name}」` : title}
          </motion.h2>
        </AnimatePresence>
        <p className="body-text text-ink-2">{caption}</p>
      </motion.div>
    </div>
  );
}
