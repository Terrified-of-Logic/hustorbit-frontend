import { useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router';
import { ApiError, describeError } from '@/app/api';
import { useApp } from '@/app/store';
import { useReturnPath } from '@/app/return-path';
import { BrandPanel } from '@/components/BrandPanel';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type Mode = 'login' | 'register';
type CredentialField = 'nickname' | 'password';
type FieldErrors = Partial<Record<CredentialField, string>>;

function registrationErrors(nickname: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  const nicknameLength = [...nickname].length;
  if (nicknameLength < 2 || nicknameLength > 20) {
    errors.nickname = '昵称须为 2–20 个字符';
  }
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
  const returnTo = useReturnPath();
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>('login');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  if (account) return <Navigate to={returnTo} replace />;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const trimmedNickname = nickname.trim();
    const showFieldErrors = (errors: FieldErrors) => {
      setFieldErrors(errors);
      const field = errors.nickname ? 'nickname' : errors.password ? 'password' : null;
      if (field) form.querySelector<HTMLInputElement>(`[name=${field}]`)?.focus();
    };

    setError(null);
    const errors: FieldErrors = mode === 'register' ? registrationErrors(trimmedNickname, password) : {};
    if (!trimmedNickname) errors.nickname = '请输入昵称';
    if (!password) errors.password = '请输入密码';
    if (errors.nickname || errors.password) {
      showFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setBusy(true);
    try {
      await authenticate(mode, trimmedNickname, password);
      navigate(returnTo, { replace: true });
    } catch (cause) {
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

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="canvas-grain grid min-h-dvh bg-paper lg:grid-cols-[1fr_1.1fr]"
    >
      <BrandPanel
        logoTo="/"
        magnetic
        heading={(
          <>
            华中科技大学
            <br />
            学业规划平台
          </>
        )}
      />
      <div className="site-canvas surface-warm flex flex-col justify-center overflow-hidden px-6 py-4 sm:px-12 sm:py-10 lg:px-20">
        <div aria-hidden="true" className="auth-art" />
        <div className="relative z-10 mx-auto w-full max-w-sm">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mb-5 sm:mb-10 lg:hidden"
          >
            <Link to="/" aria-label="回到首页" className="inline-flex">
              <Logo />
            </Link>
          </motion.div>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="border-t border-line-strong pt-4 sm:pt-6"
          >
            <h1 className="h2">{mode === 'login' ? '欢迎回来' : '创建账号'}</h1>
          </motion.div>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 sm:mt-8"
          >
            <Tabs
              value={mode}
              onValueChange={(value) => {
                setMode(value as Mode);
                setShowPassword(false);
                setFieldErrors({});
                setError(null);
              }}
            >
              <TabsList className="w-full bg-paper-2">
                <TabsTrigger value="login" className="data-[state=active]:bg-ink data-[state=active]:text-paper">
                  登录
                </TabsTrigger>
                <TabsTrigger value="register" className="data-[state=active]:bg-ink data-[state=active]:text-paper">
                  注册
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </motion.div>

          <motion.form
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 space-y-4 sm:mt-6 sm:space-y-5"
            onSubmit={submit}
          >
            <div className="space-y-1.5">
              <Label htmlFor="nickname">昵称</Label>
              <Input id="nickname" name="nickname" className="h-11" value={nickname} autoComplete="username"
                aria-invalid={Boolean(fieldErrors.nickname)}
                aria-describedby={fieldErrors.nickname ? 'nickname-error' : mode === 'register' ? 'nickname-hint' : undefined}
                onChange={(event) => editField('nickname', event.target.value)} />
              {fieldErrors.nickname ? <p id="nickname-error" role="alert" className="text-sm text-destructive">{fieldErrors.nickname}</p>
                : mode === 'register' ? <p id="nickname-hint" className="text-xs text-muted-foreground">2–20 个字符</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">密码</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  className="h-11 pr-12"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'password-error' : mode === 'register' ? 'password-hint' : undefined}
                  onChange={(event) => editField('password', event.target.value)}
                />
                <Button type="button" size="icon-lg" variant="ghost" className="absolute top-0 right-0"
                  aria-label={showPassword ? '隐藏密码' : '显示密码'} onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff /> : <Eye />}
                </Button>
              </div>
              {fieldErrors.password ? <p id="password-error" role="alert" className="text-sm text-destructive">{fieldErrors.password}</p>
                : mode === 'register' ? <p id="password-hint" className="text-xs text-muted-foreground">至少 6 个字符，最多 72 字节</p> : null}
            </div>
            {error ? <p role="alert" className="text-sm text-destructive-ink">{error}</p> : null}
            <Button type="submit" className="h-11 w-full" disabled={busy}>
              {busy ? '正在连接…' : mode === 'login' ? '登录' : '注册'}
            </Button>
          </motion.form>

          <motion.div
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="mt-2 sm:mt-6"
          >
            <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-[14px] leading-[24px] text-ink-2 transition-colors hover:text-ink">
              <ArrowLeft className="size-3.5" />
              回到首页
            </Link>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
