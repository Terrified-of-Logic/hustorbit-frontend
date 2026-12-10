import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router';
import { describeError } from '@/app/api';
import { useApp, useProfile } from '@/app/store';
import { BrandPanel } from '@/components/BrandPanel';
import { Logo } from '@/components/Logo';
import { Planet } from '@/components/cosmos/Planet';
import { Starfield } from '@/components/cosmos/Starfield';
import { ThemeToggle } from '@/components/cosmos/ThemeToggle';
import { ProfileFields, profileDraft, toProfile } from '@/components/ProfileFields';
import { Button } from '@/components/ui/button';

export function OnboardingPage() {
  const { account } = useApp();
  const { record, busy, saveProfile } = useProfile();
  const name = account?.nickname ?? '';
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState(() => profileDraft(record));
  const [error, setError] = useState<string | null>(null);

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="relative grid min-h-screen lg:grid-cols-[1fr_1.1fr]"
    >
      <Starfield />
      <ThemeToggle className="fixed! top-5 right-5 z-40" />
      <BrandPanel
        seed={name}
        withSatellite
        caption="你的个人 Agent 卫星已经入轨，填好画像后，它会围绕这颗星球为你回答问题"
      />
      <div className="relative z-10 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-lg">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Logo />
            <Planet size={56} seed={name} showMoons={false} />
          </div>
          <div>
            <div className="meta-zh">第 1 步 · 绘制星球地貌</div>
            <h1 className="h2 mt-2 text-shimmer">先填写画像</h1>
            <p className="body-text mt-2 text-ink-2">比赛、课程、学业三条轨道都读这份画像，之后可在账号页修改</p>
          </div>
          <form className="mt-8" onSubmit={async (event) => {
            event.preventDefault();
            setError(null);
            try {
              await saveProfile(toProfile(draft));
              navigate('/app', { replace: true });
            } catch (cause) {
              setError(describeError(cause));
            }
          }}>
            <ProfileFields value={draft} onChange={setDraft} />
            {error ? <p role="alert" className="mt-4 text-sm text-destructive-ink">{error}</p> : null}
            <Button type="submit" disabled={busy} className="mt-8 h-11 w-full rounded-full">
              {busy ? '保存中…' : '进入我的星系'}
            </Button>
          </form>
        </div>
      </div>
    </motion.div>
  );
}
