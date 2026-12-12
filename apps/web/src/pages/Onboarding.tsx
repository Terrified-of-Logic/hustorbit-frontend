import { useState } from 'react';
import { useNavigate } from 'react-router';
import { describeError } from '@/app/api';
import { useApp, useProfile } from '@/app/store';
import { BrandPanel } from '@/components/BrandPanel';
import { Logo } from '@/components/Logo';
import { SiteCanvas } from '@/components/SiteCanvas';
import { ProfileFields, profileDraft, profileDraftComplete, toProfile } from '@/components/ProfileFields';
import { Button } from '@/components/ui/button';

export function OnboardingPage() {
  const { record, busy, saveProfile } = useProfile();
  const { logout, consent } = useApp();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => profileDraft(record));
  const [error, setError] = useState<string | null>(null);

  return (
    <SiteCanvas className="grid lg:h-dvh lg:grid-cols-[1fr_1.1fr] lg:overflow-hidden">
      <BrandPanel />
      <div className="flex flex-col overflow-y-auto px-6 py-6 sm:px-10 lg:h-dvh lg:px-16 lg:py-8">
        <div className="mx-auto my-auto w-full max-w-2xl">
          <div className="mb-6 lg:hidden">
            <Logo />
          </div>
          <div className="border-t border-line-strong pt-5">
            <h1 className="h2">填写画像</h1>
            {consent?.extractProfile && consent.autoApplyProfile ? (
              <p className="mt-2 text-sm text-ink-2">星伴AI会根据对话与个人数据整理你的学业偏好，可在设置中关闭</p>
            ) : null}
          </div>
          <form className="mt-5" onSubmit={async (event) => {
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
            <Button type="submit" disabled={busy || !profileDraftComplete(draft)} className="mt-5 h-10 w-full">
              {busy ? '保存中…' : '进入工作区'}
            </Button>
            {!profileDraftComplete(draft) && !busy ? <p className="mt-3 text-sm text-ink-2">填完学院、专业、入学年份和年级就能进入工作区</p> : null}
            <Button type="button" variant="ghost" className="mt-2 w-full" onClick={() => { logout(); navigate('/auth', { replace: true }); }}>
              换个账号
            </Button>
          </form>
        </div>
      </div>
    </SiteCanvas>
  );
}
