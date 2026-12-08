'use client';
import { useT } from '@/lib/i18n';
import { AccountExports } from './account-exports';
import { localAuthMessages } from './local-auth-messages';
import { EmailVerification } from './account-email';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { readStoryReturn, withStoryReturn, storyAfterAuth, authFormKey } from './story-return';
import { StoryReturnLink } from './story-return-link';
import { useLaunchGate } from './game/use-launch-gate';
import { useState, useEffect, type FormEvent } from 'react';
import {
  ArrowRight,
  Fingerprint,
  Laptop,
  ShieldCheck,
  UserRound,
  SlidersHorizontal,
  LockKeyhole,
  Download,
  Trash2,
  Mail,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  api,
  useClient,
  useResource,
  errorMessage,
  useDate,
  assetUrl,
  type User,
  type Settings,
} from '@/lib/client';
import {
  Button,
  ButtonLink,
  Empty,
  ErrorBox,
  Field,
  Input,
  Loading,
  Modal,
  PageHeading,
  Panel,
  Select,
  Tabs,
  Textarea,
  Toggle,
  UploadField,
} from './ui';
export function AuthPage({ signup = false, reset = false }: { signup?: boolean; reset?: boolean }) {
  const returnTo = readStoryReturn(useSearchParams());
  return (
    <AuthForm
      key={authFormKey(signup, reset, returnTo)}
      signup={signup}
      reset={reset}
      returnTo={returnTo}
    />
  );
}
function AuthForm({
  signup,
  reset,
  returnTo,
}: {
  signup: boolean;
  reset: boolean;
  returnTo: string | null;
}) {
  const { t: tr, locale } = useT();
  const router = useRouter();
  const authGate = useLaunchGate(`auth:${signup}:${reset}:${returnTo}`);
  const localPreview = useResource<{ localAdminAlias: boolean }>(
    !signup && !reset ? '/auth/local-preview' : null,
  );
  const providers = useResource<{ google: boolean; password?: boolean }>('/auth/providers');
  // The password form shows unless the server says sign-in is Google only.
  const passwordForm = providers.data?.password !== false;
  const [googleErrorSeen, setGoogleErrorSeen] = useState(false);
  const googleError = useSearchParams().get('googleError');
  const localAlias = !signup && !reset && localPreview.data?.localAdminAlias === true;
  const localText = localAuthMessages[locale];
  const { setUser, toast } = useClient();
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const lease = authGate.begin();
    if (!lease) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    // Keep the existing registration contract; login is the only public identity.
    if (signup) {
      data.name = data.handle;
      data.language = locale;
    }
    setBusy(true);
    setError('');
    try {
      if (reset) {
        const response = await api<{ code: string }>('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        if (!authGate.accepts(lease)) return;
        setResult(
          response.code === 'EMAIL_DELIVERY_UNAVAILABLE'
            ? 'Почтовая доставка не подключена. Восстановление доступа пока недоступно.'
            : 'Если такой аккаунт существует, письмо со ссылкой восстановления придёт на его email.',
        );
      } else {
        const r = await api<{ user: User }>(signup ? '/auth/register' : '/auth/login', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        if (signup && !(r.user.emailVerificationRequired && !r.user.emailVerified)) {
          r.user = await api<User>('/account/settings', {
            method: 'PATCH',
            body: JSON.stringify({ language: locale }),
          });
        }
        if (!authGate.accepts(lease)) return;
        setUser(r.user);
        toast(signup ? tr('Добро пожаловать в Dreamwalk') : tr('С возвращением'));
        router.push(
          r.user.emailVerificationRequired && !r.user.emailVerified
            ? '/account/sessions'
            : storyAfterAuth(r.user.onboarded, returnTo),
        );
      }
    } catch (e) {
      if (authGate.accepts(lease)) setError(errorMessage(e));
    } finally {
      if (authGate.finish(lease)) setBusy(false);
    }
  }
  return (
    <div className="auth-layout" data-auth-mode={reset ? 'reset' : signup ? 'signup' : 'signin'}>
      <div className="auth-art">
        <div className="eyebrow">{tr('ПЕРВАЯ СТРАНИЦА ТВОЕЙ ИСТОРИИ')}</div>
        <h1>
          {tr('Обычный день.')}
          <br />
          <em>
            {tr('Необыкновенное')}
            <br />
            {tr('продолжение.')}
          </em>
        </h1>
        <p>
          {tr('Мир начинается с любопытства.')}
          <br />
          {tr('Осталось открыть дверь.')}
        </p>
        <span className="auth-star">✧</span>
      </div>
      <Panel className="auth-form">
        <span className="eyebrow">{tr('DREAMWALK ACCOUNT')}</span>
        <h2>
          {reset
            ? tr('Восстановить доступ')
            : signup
              ? tr('Начнём знакомство')
              : tr('Рады снова видеть')}
        </h2>
        <p className="muted">
          {reset
            ? tr('Укажи email своего аккаунта.')
            : signup
              ? tr('Один аккаунт — бесконечно много историй.')
              : tr('Твои миры и герои ждут тебя.')}
        </p>
        {googleError && !googleErrorSeen && (
          <ErrorBox
            message={
              googleError === 'existing_account'
                ? passwordForm
                  ? tr('Этот email уже зарегистрирован. Войди по паролю или восстанови доступ.')
                  : tr(
                      'Этот email уже привязан к другому входу. Напиши нам, и мы поможем вернуть доступ.',
                    )
                : tr('Вход через Google не завершён. Попробуй снова.')
            }
          />
        )}
        {(!reset || !passwordForm) && providers.data?.google && (
          <a className="button secondary" href="/api/v1/auth/google/start">
            {tr('Войти через Google')}
          </a>
        )}
        {passwordForm && (
          <form
            method="post"
            className="stack"
            onSubmit={submit}
            onInput={() => setGoogleErrorSeen(true)}
          >
            {signup && (
              <>
                <Field
                  label={tr('Логин')}
                  hint={tr('3–30 символов: латинские буквы, цифры и подчёркивание')}
                >
                  <Input
                    aria-label={tr('Логин')}
                    name="handle"
                    autoComplete="username"
                    required
                    pattern="[a-zA-Z0-9_]{3,30}"
                    placeholder="wanderer"
                  />
                </Field>
              </>
            )}
            <div className="field auth-field">
              <label className="auth-field-label" htmlFor="auth-email">
                {localAlias ? localText.identifier : tr('Электронная почта')}
              </label>
              <div className="auth-input-wrap">
                <Mail aria-hidden="true" size={28} />
                <Input
                  id="auth-email"
                  name="email"
                  type={localAlias ? 'text' : 'email'}
                  autoComplete={localAlias ? 'username' : 'email'}
                  required
                  maxLength={254}
                  placeholder={localAlias ? localText.identifier : tr('Электронная почта')}
                  aria-describedby={localAlias ? 'auth-local-hint' : undefined}
                />
              </div>
              {localAlias && <small id="auth-local-hint">{localText.hint}</small>}
            </div>
            {!reset && (
              <div className="field auth-field">
                <label className="auth-field-label" htmlFor="auth-password">
                  {tr('Пароль')}
                </label>
                <div className="auth-input-wrap auth-password-wrap">
                  <LockKeyhole aria-hidden="true" size={28} />
                  <Input
                    id="auth-password"
                    name="password"
                    type={passwordVisible ? 'text' : 'password'}
                    autoComplete={signup ? 'new-password' : 'current-password'}
                    required
                    minLength={signup ? 10 : 1}
                    maxLength={128}
                    placeholder={tr('Пароль')}
                    aria-describedby={signup ? 'auth-password-hint' : undefined}
                  />
                  <button
                    type="button"
                    className="auth-password-toggle"
                    aria-label={passwordVisible ? tr('Скрыть пароль') : tr('Показать пароль')}
                    aria-pressed={passwordVisible}
                    aria-controls="auth-password"
                    onClick={() => setPasswordVisible((visible) => !visible)}
                  >
                    {passwordVisible ? (
                      <EyeOff size={26} aria-hidden="true" />
                    ) : (
                      <Eye size={26} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {signup && (
                  <small id="auth-password-hint">
                    {tr('Не менее 10 символов. Не используй пароль от других сервисов.')}
                  </small>
                )}
              </div>
            )}
            <ErrorBox message={error} />
            {result && (
              <div className="notice" role="status">
                {tr(result)}
              </div>
            )}
            <Button busy={busy}>
              {reset
                ? tr('Проверить восстановление')
                : signup
                  ? tr('Создать аккаунт')
                  : tr('Войти')}
            </Button>
          </form>
        )}
        {passwordForm && !reset && !signup && (
          <Link className="auth-sub-link" href={withStoryReturn('/auth/reset-password', returnTo)}>
            {tr('Не помню пароль')}
          </Link>
        )}
        <div className="auth-switch">
          <span>
            {signup ? tr('Уже есть аккаунт?') : tr('Впервые здесь?')}{' '}
            <Link href={withStoryReturn(signup ? '/auth/sign-in' : '/auth/sign-up', returnTo)}>
              {signup ? tr('Войти') : tr('Создать аккаунт')}
            </Link>
          </span>
        </div>
        <StoryReturnLink intent={returnTo} />
        <p className="legal-note">
          {tr('Продолжая, ты принимаешь')} <Link href="/terms">{tr('условия использования')}</Link>{' '}
          {tr('и')} <Link href="/privacy">{tr('правила приватности')}</Link>
          {tr('. Это локальная платформа раннего доступа, без платежей.')}
        </p>
      </Panel>
    </div>
  );
}
export function Protected({
  children,
  admin = false,
}: {
  children: React.ReactNode;
  admin?: boolean;
}) {
  const { t: tr } = useT();
  const returnTo = readStoryReturn(useSearchParams());
  const { user, loading } = useClient();
  if (loading) return <Loading />;
  if (!user)
    return (
      <Empty
        title={tr('У каждой истории есть имя')}
        description={tr('Войди, чтобы сохранить открытия, создавать героев и работать в студии.')}
        action={
          <div className="row">
            <ButtonLink href={withStoryReturn('/auth/sign-in', returnTo)}>{tr('Войти')}</ButtonLink>
            <ButtonLink href={withStoryReturn('/auth/sign-up', returnTo)} variant="secondary">
              {tr('Создать аккаунт')}
            </ButtonLink>
          </div>
        }
      />
    );
  if (user.emailVerificationRequired && !user.emailVerified) return <EmailVerification />;
  if (admin && user.role !== 'admin')
    return (
      <Empty
        title={tr('Этот раздел только для команды')}
        description={tr('Для управления платформой нужны права администратора.')}
        action={<ButtonLink href="/home">{tr('На главную')}</ButtonLink>}
      />
    );
  return children;
}
export function OnboardingPage() {
  const { t: tr, taxonomy } = useT();
  const { user, setUser, toast } = useClient();
  const router = useRouter();
  const returnTo = readStoryReturn(useSearchParams());
  const onboardingGate = useLaunchGate(`onboarding:${user?.id}:${returnTo}`);
  const [purpose, setPurpose] = useState('both'),
    [genres, setGenres] = useState<string[]>([]),
    [profilePublic, setPublic] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <>
      <PageHeading
        eyebrow={tr('ДОБРО ПОЖАЛОВАТЬ')}
        title={tr('Твоя история начинается здесь')}
        description={tr(
          'Немного о тебе — чтобы этот мир стал чуть ближе. Всё можно изменить позже.',
        )}
      />
      <StoryReturnLink intent={returnTo} />
      <Panel className="form-panel">
        <form
          method="post"
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const lease = onboardingGate.begin();
            if (!lease) return;
            setBusy(true);
            try {
              setUser(
                await api<User>('/account/onboarding', {
                  method: 'POST',
                  body: JSON.stringify({
                    genres,
                    purpose,
                    profilePublic,
                  }),
                }),
              );
              if (!onboardingGate.accepts(lease)) return;
              toast(tr('Теперь здесь немного больше тебя'));
              router.push(storyAfterAuth(true, returnTo));
            } catch (e) {
              if (onboardingGate.accepts(lease)) setError(errorMessage(e));
            } finally {
              if (onboardingGate.finish(lease)) setBusy(false);
            }
          }}
        >
          <Field label={tr('Что привело тебя сюда?')}>
            <Select value={purpose} onChange={(e) => setPurpose(e.target.value)}>
              <option value="both">{tr('Хочу играть и создавать')}</option>
              <option value="play">{tr('Хочу исследовать миры')}</option>
              <option value="create">{tr('Хочу рассказывать истории')}</option>
            </Select>
          </Field>
          <fieldset className="fieldset">
            <legend>{tr('Какие истории тебе ближе?')}</legend>
            <div className="filter-chips">
              {['Фэнтези', 'Тайна', 'Приключения', 'Мистика', 'Научная фантастика'].map((g) => (
                <button
                  type="button"
                  aria-pressed={genres.includes(g)}
                  className={genres.includes(g) ? 'active' : ''}
                  key={g}
                  onClick={() =>
                    setGenres(genres.includes(g) ? genres.filter((v) => v !== g) : [...genres, g])
                  }
                >
                  {taxonomy(g)}
                </button>
              ))}
            </div>
          </fieldset>
          <Toggle
            label={tr('Публичный профиль')}
            description={tr('Другие смогут увидеть твой логин, описание и опубликованные истории.')}
            checked={profilePublic}
            onChange={setPublic}
          />
          <ErrorBox message={error} />
          <Button busy={busy}>
            {tr('Открыть Dreamwalk')}
            <ArrowRight size={17} />
          </Button>
        </form>
      </Panel>
    </>
  );
}
export function AccountPage({ path }: { path: string }) {
  const { t: tr } = useT();
  const tab = path.split('/')[2] || 'profile';
  return (
    <div className="account-design">
      <PageHeading
        eyebrow={tr('ТВОЁ ПРОСТРАНСТВО')}
        title={tr('Настроить под себя')}
        description={
          tab === 'profile' ? tr('Имя, привычки и границы. Здесь всё по-твоему.') : undefined
        }
      />
      <Tabs
        items={(
          [
            ['profile', tr('Профиль'), UserRound],
            ['settings', tr('Предпочтения'), SlidersHorizontal],
            ['privacy', tr('Приватность'), ShieldCheck],
            ['sessions', tr('Безопасность'), LockKeyhole],
          ] as const
        ).map(([key, label, Icon]) => ({
          href: `/account/${key}`,
          label,
          icon: <Icon size={24} aria-hidden="true" />,
          active: tab === key,
        }))}
      />
      {tab === 'profile' ? (
        <ProfileForm />
      ) : tab === 'sessions' ? (
        <SecurityForm />
      ) : (
        <SettingsForm key={tab} privacy={tab === 'privacy'} />
      )}
    </div>
  );
}
function ProfileForm() {
  const { t: tr } = useT();
  const { user, setUser, toast } = useClient();
  const [handle, setHandle] = useState(user?.handle || ''),
    [bio, setBio] = useState(user?.bio || ''),
    [avatar, setAvatar] = useState(user?.avatarAssetId),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <div className="account-layout">
      <Panel className="account-profile-panel">
        <h2>{tr('Так тебя увидят другие')}</h2>
        <form
          method="post"
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              setUser(
                await api<User>('/account/profile', {
                  method: 'PATCH',
                  body: JSON.stringify({
                    handle,
                    bio,
                    avatarAssetId: avatar || null,
                  }),
                }),
              );
              toast(tr('Профиль сохранён'));
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="profile-upload">
            <span className="avatar large">
              {avatar ? <img alt={tr('Аватар')} src={assetUrl(avatar)} /> : handle[0]}
            </span>
            <UploadField label={tr('Изменить аватар')} onUploaded={(a) => setAvatar(a.id)} />
          </div>
          <div className="field-grid">
            <Field label={tr('Логин')}>
              <Input
                required
                pattern="[a-zA-Z0-9_]{3,30}"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
              />
            </Field>
          </div>
          <Field
            label={tr('О себе')}
            hint={tr('Необязательно рассказывать всё. Пара слов — уже начало.')}
          >
            <Textarea
              maxLength={2000}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={tr('Исследую неизведанные миры и собираю истории…')}
            />
          </Field>
          <ErrorBox message={error} />
          <div className="form-actions">
            <Button busy={busy}>{tr('Сохранить профиль')}</Button>
          </div>
        </form>
      </Panel>
      <Panel className="quiet-panel account-profile-story">
        <img
          className="account-story-art"
          src="/images/account-castle.webp"
          alt=""
          width={1672}
          height={941}
        />
        <h3>{tr('Это ты. А герой — отдельная история.')}</h3>
        <p>
          {tr(
            'Профиль представляет тебя на платформе. Для будущих приключений можно создавать отдельных героев.',
          )}
        </p>
        <ButtonLink href="/my-characters" variant="secondary">
          {tr('Мои герои')}
          <ArrowRight size={16} />
        </ButtonLink>
      </Panel>
    </div>
  );
}
function SettingsForm({ privacy }: { privacy: boolean }) {
  const { t: tr } = useT();
  const { user, setUser, toast } = useClient();
  const [settings, setSettings] = useState<Settings>(user!.settings),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [deleting, setDeleting] = useState(false),
    [confirmation, setConfirmation] = useState(''),
    [password, setPassword] = useState('');
  // Google-only accounts have no password; the signed-in session plus DELETE confirms removal.
  const passwordConfirms =
    useResource<{ password?: boolean }>('/auth/providers').data?.password !== false;
  const router = useRouter();
  useEffect(() => {
    if (user)
      setSettings((previous) => ({
        ...previous,
        language: user.settings.language,
        theme: user.settings.theme,
      }));
  }, [user?.settings.language, user?.settings.theme]);
  function change<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings({ ...settings, [key]: value });
  }
  return (
    <>
      <Panel
        className={
          privacy ? 'form-panel account-privacy-panel' : 'form-panel account-preferences-panel'
        }
      >
        <form
          method="post"
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              setUser(
                await api<User>('/account/settings', {
                  method: 'PATCH',
                  body: JSON.stringify(settings),
                }),
              );
              toast(tr('Настройки сохранены'));
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2>{privacy ? tr('Твои границы') : tr('Маленькие детали, большой комфорт')}</h2>
          {privacy ? (
            <>
              <Toggle
                label={tr('Публичный профиль')}
                description={tr('Имя, описание и опубликованные истории доступны другим.')}
                checked={settings.profilePublic}
                onChange={(v) => change('profilePublic', v)}
              />
              <div className="account-visibility-field">
                <Field label={tr('Видимость нового контента')}>
                  <Select
                    aria-describedby="account-visibility-description"
                    value={settings.defaultVisibility}
                    onChange={(e) =>
                      change('defaultVisibility', e.target.value as Settings['defaultVisibility'])
                    }
                  >
                    <option value="private">{tr('Приватно')}</option>
                    <option value="public">{tr('Публично')}</option>
                  </Select>
                </Field>
                <p id="account-visibility-description">
                  {tr(
                    settings.defaultVisibility === 'private'
                      ? 'Приватно: только по приглашению'
                      : 'Публично после модерации',
                  )}
                </p>
              </div>
              <div className="notice">
                {tr(
                  'Новые приключения не попадут в каталог без твоей отправки на модерацию и проверки командой.',
                )}
              </div>
            </>
          ) : (
            <>
              <div className="field-grid">
                <Field label={tr('Тема')}>
                  <Select
                    value={settings.theme}
                    onChange={(e) => change('theme', e.target.value as Settings['theme'])}
                  >
                    <option value="dark">{tr('Тёмная · сумерки')}</option>
                    <option value="light">{tr('Светлая · рассвет')}</option>
                    <option value="system">{tr('Как на устройстве')}</option>
                  </Select>
                </Field>
                <Field label={tr('Язык интерфейса')}>
                  <Select
                    value={settings.language}
                    onChange={(e) => change('language', e.target.value as Settings['language'])}
                  >
                    <option value="ru">Русский</option>
                    <option value="uk">Українська</option>
                    <option value="en">English</option>
                  </Select>
                </Field>
                <Field label={tr('Часовой пояс')}>
                  <Input
                    value={settings.timezone}
                    maxLength={100}
                    onChange={(e) => change('timezone', e.target.value)}
                  />
                </Field>
                <Field label={tr('Длина будущих ответов')}>
                  <Select
                    value={settings.replyLength}
                    onChange={(e) =>
                      change('replyLength', e.target.value as Settings['replyLength'])
                    }
                  >
                    <option value="short">{tr('Коротко')}</option>
                    <option value="balanced">{tr('Сбалансированно')}</option>
                    <option value="long">{tr('Подробно')}</option>
                  </Select>
                </Field>
              </div>
              <div className="account-preference-toggles">
                <Toggle
                  label={tr('Меньше анимации')}
                  description={tr('Спокойные переходы и минимум движения.')}
                  checked={settings.reducedMotion}
                  onChange={(v) => change('reducedMotion', v)}
                />
                <Toggle
                  label={tr('Системные уведомления')}
                  checked={settings.notifications}
                  onChange={(v) => change('notifications', v)}
                />
                <Toggle
                  label={tr('Письма на email')}
                  description={tr(
                    'Предпочтение сохраняется. Почтовая доставка пока не подключена.',
                  )}
                  checked={settings.emailNotifications}
                  onChange={(v) => change('emailNotifications', v)}
                />
                <Toggle
                  label={tr('Уведомлять о публикациях')}
                  checked={settings.publicationNotifications}
                  onChange={(v) => change('publicationNotifications', v)}
                />
                <Toggle
                  label={tr('Уведомлять о жалобах')}
                  checked={settings.reportNotifications}
                  onChange={(v) => change('reportNotifications', v)}
                />
                <Toggle
                  label={tr('Показывать подсказки о стоимости')}
                  checked={settings.costHints}
                  onChange={(v) => change('costHints', v)}
                />
                <Toggle
                  label={tr('Подтверждать дорогие действия')}
                  description={tr('Настройка для будущей игры. Сейчас платные действия отключены.')}
                  checked={settings.confirmExpensive}
                  onChange={(v) => change('confirmExpensive', v)}
                />
              </div>
            </>
          )}
          <ErrorBox message={error} />
          <div className="form-actions">
            <Button busy={busy}>{tr('Сохранить настройки')}</Button>
          </div>
        </form>
        {privacy && (
          <img
            className="account-privacy-art"
            src="/images/account-observatory.webp"
            alt=""
            width={1536}
            height={1024}
          />
        )}
      </Panel>
      {privacy && (
        <Panel className="form-panel account-data-panel">
          <h2>{tr('Управление данными')}</h2>
          <div className="account-data-row">
            <Download aria-hidden="true" size={30} />
            <AccountExports />
          </div>
          <div className="account-delete-row">
            <Trash2 aria-hidden="true" size={30} />
            <div className="account-data-copy">
              <h3>{tr('Удалить аккаунт')}</h3>
              <p className="muted">{tr('Вход будет закрыт, личные данные будут обезличены.')}</p>
            </div>
            <Button variant="danger" onClick={() => setDeleting(true)}>
              {tr('Удалить аккаунт')}
            </Button>
          </div>
        </Panel>
      )}
      {deleting && (
        <Modal title={tr('Удалить аккаунт?')} onClose={() => setDeleting(false)}>
          <p className="muted">
            {tr(
              'Вход будет закрыт, активные сессии завершатся, личные данные будут обезличены. Опубликованные версии и минимальный аудит могут сохраняться без твоего имени.',
            )}
          </p>
          <form
            method="post"
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await api('/account', {
                  method: 'DELETE',
                  body: JSON.stringify(
                    passwordConfirms ? { password, confirmation } : { confirmation },
                  ),
                });
                setUser(null);
                router.push('/');
                toast(tr('Аккаунт удалён'));
              } catch (e) {
                setError(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {passwordConfirms && (
              <Field label={tr('Текущий пароль')}>
                <Input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
            )}
            <Field label={tr('Введи DELETE для подтверждения')}>
              <Input
                required
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
              />
            </Field>
            <ErrorBox message={error} />
            <div className="form-actions">
              <Button type="button" variant="secondary" onClick={() => setDeleting(false)}>
                {tr('Отмена')}
              </Button>
              <Button variant="danger" disabled={confirmation !== 'DELETE'} busy={busy}>
                {tr('Удалить навсегда')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
function SecurityForm() {
  const passwordSignIn =
    useResource<{ password?: boolean }>('/auth/providers').data?.password !== false;
  const date = useDate();
  const { t: tr } = useT();
  const { toast, refresh } = useClient();
  const sessions = useResource<
    {
      id: string;
      createdAt: string;
      lastSeenAt: string;
      userAgent: string;
      current: boolean;
    }[]
  >('/account/sessions');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <div className="account-layout account-security-layout">
      <EmailVerification />
      {passwordSignIn && (
        <Panel className="account-password-panel">
          <h2>
            <Fingerprint size={22} />
            {tr('Сменить пароль')}
          </h2>
          <form
            method="post"
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              setBusy(true);
              try {
                await api('/account/password', {
                  method: 'POST',
                  body: JSON.stringify(Object.fromEntries(new FormData(form))),
                });
                toast(tr('Пароль изменён. Другие сессии завершены.'));
                form.reset();
                sessions.reload();
              } catch (e) {
                setError(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <AccountPasswordField name="currentPassword" />
            <AccountPasswordField name="newPassword" />
            <ErrorBox message={error} />
            <Button busy={busy}>{tr('Изменить пароль')}</Button>
          </form>
        </Panel>
      )}
      <Panel className="account-session-panel">
        <h2>
          <ShieldCheck size={22} />
          {tr('Активные сессии')}
        </h2>
        <p className="muted">{tr('Не узнаёшь устройство? Заверши его сеанс.')}</p>
        <ErrorBox message={sessions.error} retry={sessions.reload} />
        {sessions.loading ? (
          <Loading />
        ) : (
          <div className="account-session-list">
            {sessions.data?.map((s) => (
              <div className="session-row" key={s.id} data-current={s.current}>
                <Laptop size={30} aria-hidden="true" />
                <div>
                  <strong>{s.current ? tr('Это устройство') : tr('Браузер')}</strong>
                  <small title={s.userAgent}>{sessionDeviceLabel(s.userAgent)}</small>
                  <small>
                    {tr('Последняя активность: {date}', {
                      date: date(s.lastSeenAt),
                    })}
                  </small>
                </div>
                <Button
                  variant="ghost"
                  onClick={async () => {
                    try {
                      await api(`/account/sessions/${s.id}`, {
                        method: 'DELETE',
                        body: '{}',
                      });
                      sessions.reload();
                      await refresh();
                      toast(tr('Сессия завершена'));
                    } catch (e) {
                      toast(errorMessage(e));
                    }
                  }}
                >
                  {tr('Завершить')}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function AccountPasswordField({ name }: { name: 'currentPassword' | 'newPassword' }) {
  const { t: tr } = useT();
  const [visible, setVisible] = useState(false);
  const current = name === 'currentPassword';
  const id = current ? 'account-current-password' : 'account-new-password';
  const label = current ? tr('Текущий пароль') : tr('Новый пароль');
  return (
    <div className="field account-password-field">
      <label htmlFor={id}>{label}</label>
      <div className="account-password-input">
        <LockKeyhole size={22} aria-hidden="true" />
        <Input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={current ? 'current-password' : 'new-password'}
          required
          minLength={current ? undefined : 10}
          maxLength={current ? undefined : 128}
        />
        <button
          type="button"
          className="account-password-toggle"
          aria-label={visible ? tr('Скрыть пароль') : tr('Показать пароль')}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? <EyeOff size={22} aria-hidden="true" /> : <Eye size={22} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

function sessionDeviceLabel(agent: string) {
  const browser = /Edg\/|EdgiOS\/|EdgA\//.test(agent)
    ? 'Edge'
    : /Firefox\/|FxiOS\//.test(agent)
      ? 'Firefox'
      : /Chrome\/|CriOS\//.test(agent)
        ? 'Chrome'
        : /Safari\//.test(agent)
          ? 'Safari'
          : agent.slice(0, 65);
  const platform = /Android/.test(agent)
    ? 'Android'
    : /iPhone|iPad/.test(agent)
      ? 'iOS'
      : /Windows/.test(agent)
        ? 'Windows'
        : /Macintosh/.test(agent)
          ? 'macOS'
          : /Linux/.test(agent)
            ? 'Linux'
            : '';
  return platform ? `${browser} · ${platform}` : browser;
}
