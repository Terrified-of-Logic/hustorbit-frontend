import { useState } from 'react';
import { useNavigate } from 'react-router';
import { describeError } from '@/app/api';
import { useApp, useProfile } from '@/app/store';
import { useReturnPath } from '@/app/return-path';
import { BrandPanel } from '@/components/BrandPanel';
import { Logo } from '@/components/Logo';
import { SiteCanvas } from '@/components/SiteCanvas';
import { ProfileFields, profileDraft, profileDraftComplete, toProfile } from '@/components/ProfileFields';
import { Button } from '@/components/ui/button';

export function OnboardingPage() {
  const { record, busy, saveProfile } = useProfile();
  const { logout } = useApp();
  const navigate = useNavigate();
  const returnTo = useReturnPath();
  const [draft, setDraft] = useState(() => profileDraft(record));
  const [error, setError] = useState<string | null>(null);

  return (
    <SiteCanvas className="surface-warm grid lg:h-dvh lg:grid-cols-[1fr_1.1fr] lg:overflow-hidden">
      <BrandPanel
        magnetic
        kicker="YOUR ORBIT"
        heading={(
          <>
            把课程、比赛和学业
            <br />
            放在一起
          </>
        )}
      />
      <div className="flex flex-col overflow-y-auto px-6 py-6 sm:px-10 lg:h-dvh lg:px-16 lg:py-8">
        <div className="mx-auto my-auto w-full max-w-2xl">
          <div className="mb-6 lg:hidden">
            <Logo />
          </div>
          <div className="border-t border-line-strong pt-5">
            <h1 className="h2">完善个人资料</h1>
          </div>
          <form className="mt-5" onSubmit={async (event) => {
            event.preventDefault();
            setError(null);
            try {
              await saveProfile(toProfile(draft));
              navigate(returnTo, { replace: true });
            } catch (cause) {
              setError(describeError(cause));
            }
          }}>
            <ProfileFields essentialsOnly value={draft} onChange={setDraft} />
            <p className="mt-4 text-sm text-ink-2">兴趣和备赛偏好可稍后在个人设置中补充。</p>
            {error ? <p role="alert" className="mt-4 text-sm text-destructive-ink">{error}</p> : null}
            <Button type="submit" disabled={busy || !profileDraftComplete(draft)} className="mt-5 h-10 w-full">
              {busy ? '保存中…' : returnTo.startsWith('/app/competitions?') ? '保存并返回赛事' : '进入工作区'}
            </Button>
            <Button type="button" variant="ghost" className="mt-2 w-full" onClick={async () => { await logout(); navigate('/auth', { replace: true, state: { returnTo } }); }}>
              换个账号
            </Button>
          </form>
        </div>
      </div>
    </SiteCanvas>
  );
}
