import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router';
import { ApiError, describeError } from '@/app/api';
import { useApp } from '@/app/store';
import { BrandPanel } from '@/components/BrandPanel';
import { Logo } from '@/components/Logo';
import { Planet } from '@/components/cosmos/Planet';
import { PlanetForge } from '@/components/cosmos/PlanetForge';
import { Starfield } from '@/components/cosmos/Starfield';
import { ThemeToggle } from '@/components/cosmos/ThemeToggle';
import type { PlanetStyle } from '@/components/cosmos/planet-look';
import { savePlanetStyle } from '@/components/cosmos/planet-style';
import { MottoField, MottoText } from '@/components/cosmos/StarMotto';
import { requestWarp } from '@/components/cosmos/WarpIntro';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type Mode = 'login' | 'register';
type CredentialField = 'nickname' | 'password';
type FieldErrors = Partial<Record<CredentialField, string>>;
/** 注册分四步：命名 → 塑造 → 星语 → 点亮。 */
type Step = 0 | 1 | 2 | 3;
const LAST_STEP: Step = 3;

const EASE = [0.22, 1, 0.36, 1] as const;
const STEPS = ['命名', '塑造', '星语', '点亮'] as const;
const STEP_COPY: Record<Step, { title: string; body: string }> = {
  0: { title: '为星球命名', body: '昵称就是星球的名字，名字决定它与生俱来的样貌' },
  1: { title: '塑造你的星球', body: '挑选地貌、主色、行星环和卫星，左侧实时预览' },
  2: { title: '留下一句星语', body: '一句座右铭或对自己的期许，会一直挂在你的星球旁' },
  3: { title: '点亮它', body: '设置密码后，星球会在你的星系中心诞生' },
};

function nicknameError(nickname: string) {
  const length = [...nickname].length;
  return length < 2 || length > 20 ? '昵称须为 2–20 个字符' : undefined;
}

function registrationErrors(nickname: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  const nicknameMessage = nicknameError(nickname);
  if (nicknameMessage) errors.nickname = nicknameMessage;
  if ([...password].length < 6) {
    errors.password = '密码至少需要 6 个字符';
  } else if (new TextEncoder().encode(password).length > 72) {
    errors.password = '密码不能超过 72 字节，请缩短后重试';
  }
  return errors;
}

export function AuthPage() {
  const { account, authenticate } = useApp();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>('login');
  const [step, setStep] = useState<Step>(0);
  const [direction, setDirection] = useState(1);
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [planet, setPlanet] = useState<PlanetStyle>({});
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [born, setBorn] = useState(false);
  const bornTimer = useRef<number | null>(null);
  // 账号状态会先于 setBorn 更新，用 ref 提前标记，避免诞生动画还没播就被重定向。
  const celebrating = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => () => {
    if (bornTimer.current !== null) window.clearTimeout(bornTimer.current);
  }, []);

  // 切换步骤后把焦点放到该步的第一个输入框。
  useEffect(() => {
    if (mode !== 'register') return;
    const timer = window.setTimeout(() => {
      const target = step === 0 ? '[name=nickname]' : step === 2 ? '[name=motto]' : step === LAST_STEP ? '[name=password]' : 'button';
      formRef.current?.querySelector<HTMLElement>(target)?.focus();
    }, 320);
    return () => window.clearTimeout(timer);
  }, [mode, step]);

  // 注册成功后先停留片刻播放“星球诞生”，再进入工作区。
  if (account && !born && !celebrating.current) return <Navigate to="/app" replace />;

  const goTo = (next: Step) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    setError(null);
  };

  const showFieldErrors = (errors: FieldErrors) => {
    setFieldErrors(errors);
    const field = errors.nickname ? 'nickname' : errors.password ? 'password' : null;
    if (mode === 'register' && field === 'nickname' && step !== 0) {
      goTo(0);
      return;
    }
    if (field) formRef.current?.querySelector<HTMLInputElement>(`[name=${field}]`)?.focus();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || born) return;
    const trimmedNickname = nickname.trim();

    if (mode === 'register' && step < LAST_STEP) {
      if (step === 0) {
        const message = nicknameError(trimmedNickname);
        if (message) {
          showFieldErrors({ nickname: message });
          return;
        }
      }
      setFieldErrors({});
      goTo((step + 1) as Step);
      return;
    }

    setError(null);
    const errors = mode === 'register' ? registrationErrors(trimmedNickname, password) : {};
    if (errors.nickname || errors.password) {
      showFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setBusy(true);
    celebrating.current = mode === 'register' && !reduce;
    try {
      await authenticate(mode, trimmedNickname, password);
      requestWarp();
      if (mode === 'register') savePlanetStyle(trimmedNickname, { ...planet, motto: planet.motto?.trim() || undefined });
      if (celebrating.current) {
        setBorn(true);
        bornTimer.current = window.setTimeout(() => navigate('/app', { replace: true }), planet.motto?.trim() ? 3400 : 2700);
      } else {
        navigate('/app', { replace: true });
      }
    } catch (cause) {
      celebrating.current = false;
      if (cause instanceof ApiError) {
        const errors = {
          nickname: cause.code === 'NICKNAME_TAKEN' ? cause.message : cause.fields.nickname,
          password: cause.fields.password,
        };
        if (errors.nickname || errors.password) {
          showFieldErrors(errors);
          return;
        }
        if (cause.fields.body) {
          setError(cause.fields.body);
          return;
        }
      }
      setError(describeError(cause));
    } finally {
      setBusy(false);
    }
  };

  const editField = (field: CredentialField, value: string) => {
    if (field === 'nickname') setNickname(value);
    else setPassword(value);
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setError(null);
  };

  const registering = mode === 'register';
  const previewSeed = registering ? nickname : '';
  const slide = {
    initial: (dir: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: dir * 40, filter: 'blur(6px)' }),
    animate: { opacity: 1, x: 0, filter: 'blur(0px)' },
    exit: (dir: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: dir * -40, filter: 'blur(6px)' }),
  };

  const nicknameField = (
    <div className="space-y-1.5">
      <Label htmlFor="nickname">{registering ? '星球名（昵称）' : '昵称'}</Label>
      <Input id="nickname" name="nickname" className="h-11" value={nickname} autoComplete="username"
        aria-invalid={Boolean(fieldErrors.nickname)}
        aria-describedby={fieldErrors.nickname ? 'nickname-error' : registering ? 'nickname-hint' : undefined}
        onChange={(event) => editField('nickname', event.target.value)} />
      {fieldErrors.nickname ? <p id="nickname-error" role="alert" className="text-sm text-destructive">{fieldErrors.nickname}</p>
        : registering ? <p id="nickname-hint" className="text-xs text-muted-foreground">2–20 个字符，同一个名字永远对应同一颗星球</p> : null}
    </div>
  );

  const passwordField = (
    <div className="space-y-1.5">
      <Label htmlFor="password">密码</Label>
      <Input
        id="password"
        name="password"
        className="h-11"
        type="password"
        value={password}
        autoComplete={registering ? 'new-password' : 'current-password'}
        aria-invalid={Boolean(fieldErrors.password)}
        aria-describedby={fieldErrors.password ? 'password-error' : registering ? 'password-hint' : undefined}
        onChange={(event) => editField('password', event.target.value)}
      />
      {fieldErrors.password ? <p id="password-error" role="alert" className="text-sm text-destructive">{fieldErrors.password}</p>
        : registering ? <p id="password-hint" className="text-xs text-muted-foreground">至少 6 个字符，最多 72 字节</p> : null}
    </div>
  );

  const submitLabel = born
    ? '星球已点亮，正在进入轨道…'
    : busy
      ? '正在连接…'
      : !registering
        ? '登录'
        : step === LAST_STEP
          ? '点亮我的星球'
          : '下一步';

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE }}
      className="relative grid min-h-screen lg:grid-cols-[1fr_1.1fr]"
    >
      <Starfield />
      <ThemeToggle className="fixed! top-5 right-5 z-40" />
      <BrandPanel
        seed={previewSeed}
        planetStyle={registering ? planet : undefined}
        born={born}
        step={registering ? step : undefined}
        title={registering ? '注册，就是点亮一颗星球' : '欢迎回到你的星球'}
        caption={registering ? STEP_COPY[step].body : '比赛、课程、学业是绕着你运行的三条轨道'}
      />
      <div className="relative z-10 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20">
        <div className="mx-auto w-full max-w-sm">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="mb-8 flex items-center justify-between lg:hidden"
          >
            <Logo />
            <Planet size={64} seed={previewSeed} style={registering ? planet : undefined} showMoons={false} />
          </motion.div>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.06, ease: EASE }}
          >
            <div className="meta-zh">{registering ? `注册 · 第 ${step + 1} 步 / ${STEPS.length}` : '登录'}</div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.h1
                key={registering ? `r${step}` : 'login'}
                initial={reduce ? false : { opacity: 0, y: 10, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={reduce ? undefined : { opacity: 0, y: -10, filter: 'blur(8px)' }}
                transition={{ duration: 0.26, ease: EASE }}
                className="h2 mt-2 text-shimmer"
              >
                {registering ? STEP_COPY[step].title : '欢迎回来'}
              </motion.h1>
            </AnimatePresence>
            <p className="body-text mt-2 text-ink-2">
              {registering ? STEP_COPY[step].body : '只需昵称和密码，冰岩账号在登录后单独连接'}
            </p>
          </motion.div>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.12, ease: EASE }}
            className="mt-8"
          >
            <Tabs
              value={mode}
              onValueChange={(value) => {
                setMode(value as Mode);
                setStep(0);
                setFieldErrors({});
                setError(null);
              }}
            >
              <TabsList className="relative w-full rounded-full border border-line bg-muted p-1">
                {(['login', 'register'] as const).map((item) => (
                  <TabsTrigger
                    key={item}
                    value={item}
                    disabled={busy || born}
                    className="relative z-0 rounded-full border-0 bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-primary-foreground data-[state=active]:shadow-none"
                  >
                    {mode === item ? (
                      <motion.span
                        layoutId="auth-mode-pill"
                        className="absolute inset-0 -z-10 rounded-full bg-primary"
                        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    ) : null}
                    {item === 'login' ? '登录' : '注册星球'}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            {registering ? (
              <div className="forge-steps mt-4" aria-hidden>
                {STEPS.map((label, index) => (
                  <span key={label} className="forge-step">
                    <span style={{ transform: `scaleX(${index <= step ? 1 : 0})` }} />
                  </span>
                ))}
              </div>
            ) : null}
          </motion.div>

          <motion.form
            ref={formRef}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.18, ease: EASE }}
            className="mt-6 space-y-5"
            onSubmit={submit}
            noValidate
          >
            <div className="relative overflow-hidden px-1 py-1">
              <AnimatePresence mode="wait" initial={false} custom={direction}>
                <motion.div
                  key={registering ? `step-${step}` : 'login'}
                  custom={direction}
                  variants={slide}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={{ duration: 0.28, ease: EASE }}
                  className="space-y-5"
                >
                  {!registering ? (
                    <>
                      {nicknameField}
                      {passwordField}
                    </>
                  ) : step === 0 ? (
                    nicknameField
                  ) : step === 1 ? (
                    <PlanetForge seed={nickname} value={planet} onChange={setPlanet} />
                  ) : step === 2 ? (
                    <MottoField value={planet.motto ?? ''} onChange={(motto) => setPlanet((current) => ({ ...current, motto }))} />
                  ) : (
                    <>
                      <div className="flex items-center gap-3 rounded-xl border border-line bg-muted px-3 py-2.5">
                        <Planet size={40} seed={nickname} style={planet} showMoons={false} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">星球「{nickname.trim()}」</div>
                          {planet.motto?.trim() ? <div className="truncate text-xs text-ink-2">“{planet.motto.trim()}”</div> : null}
                          <button type="button" className="text-xs text-ink-2 underline-offset-4 hover:text-ink hover:underline" onClick={() => goTo(1)}>
                            返回修改外观
                          </button>
                        </div>
                      </div>
                      {passwordField}
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
            {error ? <p role="alert" className="text-sm text-destructive-ink">{error}</p> : null}
            <div className="flex gap-2">
              {registering && step > 0 ? (
                <Button type="button" variant="outline" className="h-11 rounded-full px-4" disabled={busy || born} onClick={() => goTo((step - 1) as Step)}>
                  <ArrowLeft className="size-4" />
                  上一步
                </Button>
              ) : null}
              <Button type="submit" className="h-11 flex-1 rounded-full" disabled={busy || born}>
                {submitLabel}
                {registering && step < LAST_STEP && !busy ? <ArrowRight className="size-4" /> : null}
              </Button>
            </div>
          </motion.form>

          <motion.div
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.24, ease: EASE }}
            className="mt-6"
          >
            <Link to="/" className="flex items-center gap-1.5 text-[14px] leading-[24px] text-ink-2 transition-colors hover:text-ink">
              <ArrowLeft className="size-3.5" />
              回到主页介绍
            </Link>
          </motion.div>
        </div>
      </div>

      <AnimatePresence>
        {born ? <BirthOverlay seed={nickname} style={planet} /> : null}
      </AnimatePresence>
    </motion.div>
  );
}

/** 星球诞生：暗场 → 星尘向中心汇聚 → 闪光 → 星球成形并亮出名字。 */
function BirthOverlay({ seed, style }: { seed: string; style: PlanetStyle }) {
  const particles = useRef(
    Array.from({ length: 48 }, (_, index) => {
      const angle = (index / 48) * Math.PI * 2 + Math.random() * 0.3;
      const distance = 260 + Math.random() * 320;
      return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, size: 2 + Math.random() * 3, delay: Math.random() * 0.35 };
    }),
  ).current;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      style={{ background: 'radial-gradient(circle at 50% 50%, rgba(10,14,32,0.92), rgba(2,3,8,0.98))' }}
      role="status"
      aria-live="polite"
    >
      {particles.map((particle, index) => (
        <motion.span
          key={index}
          className="absolute rounded-full bg-[#dfe4ff]"
          style={{ width: particle.size, height: particle.size, boxShadow: '0 0 8px #b9c3ff' }}
          initial={{ x: particle.x, y: particle.y, opacity: 0 }}
          animate={{ x: 0, y: 0, opacity: [0, 1, 1, 0] }}
          transition={{ duration: 0.9, delay: particle.delay, ease: [0.55, 0, 0.9, 0.4] }}
        />
      ))}
      <motion.span
        className="absolute rounded-full bg-white"
        style={{ width: 40, height: 40, filter: 'blur(4px)' }}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: [0, 1, 26], opacity: [0, 1, 0] }}
        transition={{ duration: 1.1, delay: 0.95, times: [0, 0.25, 1], ease: 'easeOut' }}
      />
      <motion.div
        initial={{ scale: 0.2, opacity: 0, rotate: -30 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 90, damping: 14, delay: 1.15 }}
        className="flex flex-col items-center gap-6"
      >
        <Planet size={220} seed={seed} style={style} />
        <motion.div
          initial={{ opacity: 0, y: 12, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.5, delay: 1.6, ease: EASE }}
          className="text-center"
        >
          <div className="kicker text-[#b9c3ff]">A NEW PLANET IS BORN</div>
          <div className="mt-2 text-[30px] leading-[36px] text-white">星球「{seed.trim()}」已点亮</div>
          {style.motto?.trim() ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 2.0, duration: 0.3 }}
              className="mt-3 text-[16px] leading-[26px] text-[#c9d0ff]"
            >
              “<MottoText text={style.motto.trim()} />”
            </motion.div>
          ) : null}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
