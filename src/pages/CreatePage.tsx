import { personalPrice } from "../lib/startRepository";
import { TelegramPhone } from "./TelegramMini";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  BriefcaseBusiness,
  Building2,
  Camera,
  Check,
  CreditCard,
  Gift,
  Globe2,
  ImagePlus,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  UserRound
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode
} from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { inside } from "../lib/telegramMini";
import { tiktokHandle } from "../../public/phone-contact/tiktok.js";
import TikTokIcon from "../components/TikTokIcon";
import CardPreview from "../components/CardPreview";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { emptyCard } from "../data/demo";
import { cardRepository } from "../lib/cardRepository";
import { promoRepository, type LaunchPromoStatus } from "../lib/promoRepository";
import { createSlug, themeColors } from "../lib/cardUtils";
import type { CardDraft, CardTemplate, CardTheme, DigitalCard, Language, CardTranslation } from "../types/card";
import WhatsAppIcon from "../components/icons/WhatsAppIcon";
import "./CreatePageFlow.css";

type FormErrors = Partial<Record<keyof CardDraft, string>>;

const NAME_PATTERN = /^[\p{L}][\p{L}'’ʼ-]{1,}(?:\s+[\p{L}][\p{L}'’ʼ-]{1,})+$/u;
const PHONE_CHARACTERS = /^[+\d\s()-]+$/;
const FACEBOOK_USERNAME_EXAMPLE = "@raqibmurodqulov";
const TELEGRAM_PHONE_EXAMPLE = "+992900000000";
const TELEGRAM_PHONE_PATTERN = /^\+992[0-9]{9}$/;
const SOCIAL_PATTERN = /^(?:https?:\/\/)?(?:www\.)?[\w.-]+(?:\/[\w.@+-]*)*\/?$|^@?[a-zA-Z0-9._-]{3,}$/;

const normalizePhoneInput = (value: string) =>
  value.replace(/[^\d+()\s-]/g, "").replace(/(?!^)\+/g, "");

const isValidTajikPhone = (value: string) => {
  if (!PHONE_CHARACTERS.test(value.trim())) return false;
  const digits = value.replace(/\D/g, "");
  return /^992\d{9}$/.test(digits) && !/^992(\d)\1{8}$/.test(digits);
};

const isValidWebsite = (value: string) => {
  try {
    const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    const url = new URL(candidate);
    return Boolean(url.hostname.includes(".") && !/\s/.test(value));
  } catch {
    return false;
  }
};

interface FieldProps {
  label: string;
  icon: ReactNode;
  error?: string;
  children: ReactNode;
  hint?: string;
}

function Field({ label, icon, error, children, hint }: FieldProps) {
  return (
    <label className="form-field">
      <span className="form-label">
        {icon}
        {label}
      </span>
      {children}
      {hint && !error && <span className="form-hint">{hint}</span>}
      {error && <span className="form-error">{error}</span>}
    </label>
  );
}

const compressImage = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const maxSize = 720;
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext("2d");
        if (!context) return reject(new Error("Canvas unavailable"));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/webp", 0.84));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

function toDraft(existing: DigitalCard): CardDraft {
  return {
    slug: existing.slug,
    photo: existing.photo,
    companyLogo: existing.companyLogo ?? "",
    fullName: existing.fullName,
    position: existing.position,
    organization: existing.organization,
    description: existing.description,
    translations: existing.translations ?? {},
    phone: existing.phone,
    secondPhone: existing.secondPhone,
    whatsapp: existing.whatsapp,
    telegram: existing.telegram,
    instagram: existing.instagram,
    facebook: existing.facebook,
    tiktok: existing.tiktok ?? "",
    email: existing.email,
    website: existing.website,
    address: existing.address,
    language: existing.language,
    theme: existing.theme,
    template: existing.template
  };
}

export default function CreatePage() {
  const { t, language, setLanguage } = useApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("edit") ?? "";
  const [accountCard, setAccountCard] = useState<DigitalCard | null>(null);
  const existing = useMemo(
    () => editId && accountCard?.id === editId ? accountCard :
      editId && !inside ? cardRepository.getById(editId) : undefined,
    [editId, accountCard]
  );
  const [form, setForm] = useState<CardDraft>(() => existing ? toDraft(existing) : emptyCard);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [checkingCard, setCheckingCard] = useState(Boolean(user));
  const [slugTouched, setSlugTouched] = useState(Boolean(existing));
  const [selectedPlan, setSelectedPlan] = useState<"promo" | "personal">("personal");
  const [promo, setPromo] = useState<LaunchPromoStatus | null>(null);
  const [submitError, setSubmitError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const socialHelpCopy = {
    ru: { title: "Где найти ник или ссылку?", items: [
      ["Telegram", `Откройте профиль в Telegram → «Изменить» → «Имя пользователя». Введите ник (@ivan_ivanov или ivan_ivanov), ссылку t.me/ivan_ivanov или номер, например ${TELEGRAM_PHONE_EXAMPLE}.`],
      ["Instagram", "Откройте свой профиль в Instagram. Имя пользователя написано под именем, например ivan_ivanov. Можно вставить ссылку instagram.com/ivan_ivanov."],
      ["TikTok", "В TikTok откройте свой профиль и скопируйте имя пользователя или ссылку на профиль."],
      ["Facebook", `Откройте свой профиль Facebook. В адресе facebook.com/raqibmurodqulov имя пользователя идёт после facebook.com/. Введите его без пробелов, например ${FACEBOOK_USERNAME_EXAMPLE} или raqibmurodqulov.`]
    ], note: "Не вставляйте пароли и личные данные, только ник или публичную ссылку." },
    tj: { title: "Ник ё пайвандро аз кучо ёбам?", items: [
      ["Telegram", `Профили худро дар Telegram кушоед → «Таҳрир» → «Номи корбар». Номи корбарро (@ivan_ivanov ё ivan_ivanov), пайванди t.me/ivan_ivanov ё рақамро, масалан ${TELEGRAM_PHONE_EXAMPLE}, ворид кунед.`],
      ["Instagram", "Профили худро дар Instagram кушоед. Номи корбар дар зери ном навишта шудааст, масалан ivan_ivanov. Пайванди instagram.com/ivan_ivanov низ мумкин аст."],
      ["TikTok", "Профили TikTok-ро кушоед ва номи корбар ё пайванди профилро нусхабардорӣ кунед."],
      ["Facebook", `Профили худро дар Facebook кушоед. Дар суроғаи facebook.com/raqibmurodqulov номи корбар пас аз facebook.com/ меояд. Онро бе фосила нависед, масалан ${FACEBOOK_USERNAME_EXAMPLE} ё raqibmurodqulov.`]
    ], note: "Парол ва маълумоти шахсиро нанависед, танҳо ник ё пайванди ошкорро." },
    en: { title: "Where do I find my username or link?", items: [
      ["Telegram", `Open your Telegram profile → Edit → Username. Enter @ivan_ivanov or ivan_ivanov, a link such as t.me/ivan_ivanov, or a phone number such as ${TELEGRAM_PHONE_EXAMPLE}.`],
      ["Instagram", "Open your Instagram profile. Your username is shown under your name, e.g. ivan_ivanov. You can also paste instagram.com/ivan_ivanov."],
      ["TikTok", "Open your TikTok profile and copy your username or profile link."],
      ["Facebook", `Open your Facebook profile. In facebook.com/raqibmurodqulov, the username comes after facebook.com/. Enter it without spaces, for example ${FACEBOOK_USERNAME_EXAMPLE} or raqibmurodqulov.`]
    ], note: "Never enter passwords or private data, only a username or a public link." }
  }[language];
  const translationCopy = {
    ru: { title: "Другие языки", hint: "Необязательно. Заполните, если визитка нужна и на других языках. Посетители смогут переключить язык на странице визитки.", name: "ФИО", position: "Должность", organization: "Организация", description: "О себе" },
    tj: { title: "Забонҳои дигар", hint: "Ихтиёрӣ. Агар варақа ба забонҳои дигар ҳам лозим бошад, пуркунед. Меҳмонҳо метавонанд забонро дар саҳифаи варақа иваз кунанд.", name: "Ному насаб", position: "Вазифа", organization: "Ташкилот", description: "Дар бораи худ" },
    en: { title: "Other languages", hint: "Optional. Fill in if you want the card in other languages too. Visitors can switch the language on the card page.", name: "Full name", position: "Position", organization: "Organization", description: "About" }
  }[language];
  const updateTranslation = (lang: Language, key: keyof CardTranslation, value: string) => {
    setForm((current) => ({
      ...current,
      translations: {
        ...current.translations,
        [lang]: { ...current.translations?.[lang], [key]: value }
      }
    }));
  };
  const builderCopy = {
    ru: {
      invalidImage: "Выберите файл изображения", imageFailed: "Не удалось обработать изображение",
      profileHint: "Основные данные вашего профиля", companyLogo: "Логотип компании", companyLogoHint: "Отдельный логотип для верхней части визитки", uploadLogo: "Загрузить логотип",
      namePlaceholder: "Фируз Саидов", positionPlaceholder: "Руководитель", companyPlaceholder: "Название компании",
      descriptionPlaceholder: "Расскажите коротко о своей работе и преимуществах...", contactsHint: "Добавьте удобные способы связи",
      addressPlaceholder: "Душанбе, проспект Рӯдакӣ, 1", socialHint: "Соцсети необязательны. Если хотите их добавить, укажите ссылку или имя пользователя без пробелов.",
      facebookHint: `Имя пользователя без пробелов, с @ или без него. Например, ${FACEBOOK_USERNAME_EXAMPLE}.`,
      tiktokHint: "Укажите @имя или ссылку на профиль tiktok.com/@username.",
      telegramHint: `Ник с @ или без него, ссылка или номер вида ${TELEGRAM_PHONE_EXAMPLE}.`,
      designHint: "Подберите оформление под свой образ", saving: "Сохранение...",
      previewHint: "Предпросмотр обновляется автоматически. На телефоне визитка откроется на весь экран.",
      invalidName: "Введите имя и фамилию буквами, например: Фируз Саидов.",
      invalidPosition: "Укажите настоящую должность (минимум 2 буквы).",
      invalidOrganization: "Укажите место работы или название организации.",
      invalidPhone: "Введите полный номер: +992 и 9 цифр номера.",
      invalidWebsite: "Введите корректный сайт, например: example.tj.",
      invalidSocial: "Без пробелов: @ivan_ivanov или полная ссылка, например facebook.com/ivan.ivanov.",
      invalidAddress: "Введите корректный адрес (минимум 5 символов).",
      flow: ["Данные", "Дизайн", "Предпросмотр", "Оплата", "Проверка"],
      saveContinue: "Сохранить и продолжить", resubmit: "Сохранить и отправить повторно"
    },
    tj: {
      invalidImage: "Файли тасвирро интихоб кунед", imageFailed: "Коркарди тасвир муяссар нашуд",
      profileHint: "Маълумоти асосии профили шумо", companyLogo: "Логотипи ширкат", companyLogoHint: "Логотипи алоҳида барои қисми болоии варақа", uploadLogo: "Бор кардани логотип",
      namePlaceholder: "Фирӯз Саидов", positionPlaceholder: "Роҳбар", companyPlaceholder: "Номи ширкат",
      descriptionPlaceholder: "Дар бораи фаъолият ва афзалиятҳои худ кӯтоҳ нависед...", contactsHint: "Роҳҳои муносиби тамосро илова кунед",
      addressPlaceholder: "Душанбе, хиёбони Рӯдакӣ, 1", socialHint: "Пур кардани майдонҳои шабакаҳои иҷтимоӣ ихтиёрӣ аст. Барои илова кардан пайванд ё номи корбарро бе фосила ворид кунед.",
      facebookHint: `Номи корбар бе фосила, бо @ ё бе он. Масалан, ${FACEBOOK_USERNAME_EXAMPLE}.`,
      tiktokHint: "Номи корбар ё пайванди профилро дар шакли tiktok.com/@username ворид кунед.",
      telegramHint: `Номи корбар бо @ ё бе он, пайванд ё рақам дар шакли ${TELEGRAM_PHONE_EXAMPLE}.`,
      designHint: "Ороишро мувофиқи симои худ интихоб кунед", saving: "Нигоҳдорӣ...",
      previewHint: "Пешнамоиш худкор нав мешавад. Дар телефон варақа дар тамоми экран кушода мешавад.",
      invalidName: "Ном ва насабро бо ҳарфҳо нависед, масалан: Фирӯз Саидов.",
      invalidPosition: "Вазифаи воқеиро нависед (на кам аз 2 ҳарф).",
      invalidOrganization: "Ҷойи кор ё номи ташкилотро нависед.",
      invalidPhone: "Рақами пурраро ворид кунед: +992 ва 9 рақами телефон.",
      invalidWebsite: "Суроғаи дурусти сомонаро нависед, масалан: example.tj.",
      invalidSocial: "Номи корбарро бе фосила ё пайванди пурраро ворид кунед.",
      invalidAddress: "Суроғаи дурустро ворид кунед (на кам аз 5 аломат).",
      flow: ["Маълумот", "Ороиш", "Пешнамоиш", "Пардохт", "Санҷиш"],
      saveContinue: "Нигоҳ доштан ва идома додан", resubmit: "Нигоҳ доштан ва дубора фиристодан"
    },
    en: {
      invalidImage: "Choose an image file", imageFailed: "Could not process the image",
      profileHint: "Your main profile information", companyLogo: "Company logo", companyLogoHint: "A separate logo for the top of the card", uploadLogo: "Upload logo",
      namePlaceholder: "Firuz Saidov", positionPlaceholder: "Manager", companyPlaceholder: "Company name",
      descriptionPlaceholder: "Briefly describe your work and advantages...", contactsHint: "Add convenient ways to contact you",
      addressPlaceholder: "Dushanbe, Rudaki Avenue, 1", socialHint: "Social accounts are optional. To add one, enter a link or username without spaces.",
      facebookHint: `Enter your username without spaces, with or without @. For example, ${FACEBOOK_USERNAME_EXAMPLE}.`,
      tiktokHint: "Use @username or a profile link like tiktok.com/@username.",
      telegramHint: `A username with or without @, a link, or a number like ${TELEGRAM_PHONE_EXAMPLE}.`,
      designHint: "Choose a design that matches your image", saving: "Saving...",
      previewHint: "The preview updates automatically. On a phone, the card opens full screen.",
      invalidName: "Enter first and last name using letters, for example: Firuz Saidov.",
      invalidPosition: "Enter a real job title (at least 2 letters).",
      invalidOrganization: "Enter your workplace or organization name.",
      invalidPhone: "Enter the complete number: +992 followed by 9 digits.",
      invalidWebsite: "Enter a valid website, for example: example.tj.",
      invalidSocial: "No spaces: @ivan_ivanov or a full link, e.g. facebook.com/ivan.ivanov.",
      invalidAddress: "Enter a valid address (at least 5 characters).",
      flow: ["Details", "Design", "Preview", "Payment", "Review"],
      saveContinue: "Save and continue", resubmit: "Save and resubmit"
    }
  }[language];

  useEffect(() => {
    if (existing) setLanguage(existing.language);
  }, [existing, setLanguage]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setCheckingCard(false);
      return () => { active = false; };
    }
    setCheckingCard(true);
    void cardRepository.listRemote()
      .then((cards) => {
        if (!active) return;
        const owned = cards.find(card => card.id === editId) ?? cards.find(card => !card.id.startsWith("demo-"));
        setAccountCard(owned ?? null);
        if (owned && owned.id === editId) {
          setForm(toDraft(owned));
          setSlugTouched(true);
        }
      })
      .catch(() => { if (active) setAccountCard(null); })
      .finally(() => {
        if (active) setCheckingCard(false);
      });
    return () => { active = false; };
  }, [user?.id, editId]);

  // Carry the registration details into the builder so a new account never faces
  // an empty form: the name and email given at sign-up (or by Google, Facebook,
  // Telegram) are already in place, with the card address derived from the name.
  useEffect(() => {
    if (existing || !user) return;
    const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
    const accountName = String(metadata.full_name ?? metadata.name ?? "").trim();
    const accountEmail = String(user.email ?? "").trim();
    setForm((current) => {
      const next = { ...current };
      let changed = false;
      if (!current.fullName.trim() && accountName) {
        next.fullName = accountName;
        if (!slugTouched && !current.slug.trim()) next.slug = createSlug(accountName);
        changed = true;
      }
      if (!current.email.trim() && accountEmail && !accountEmail.endsWith("@telegram.vizora.tj")) {
        next.email = accountEmail;
        changed = true;
      }
      return changed ? next : current;
    });
  }, [existing, slugTouched, user]);

  useEffect(() => {
    if (existing || inside) return;
    let active = true;
    void promoRepository.status()
      .then((status) => { if (active) setPromo(status); })
      .catch(() => { if (active) setPromo(null); });
    return () => { active = false; };
  }, [existing]);

  const statusCard = accountCard ?? existing ?? null;
  const shouldShowStatus =
    Boolean(statusCard) &&
    (!editId || statusCard?.reviewStatus === "pending");

  const statusCopy = {
    ru: {
      checking: "Проверяем вашу визитку…",
      pendingTitle: "Ваша визитка находится на проверке",
      pendingText: "Данные сохранены. После решения администратора уведомление появится в личном кабинете.",
      approvedTitle: "У вас уже есть одобренная визитка",
      approvedText: "Повторно создавать визитку не нужно. Откройте готовую визитку или измените существующую.",
      rejectedTitle: "Визитка отклонена",
      rejectedText: "Откройте уведомления, посмотрите причину и исправьте существующую визитку.",
      changesTitle: "Требуются исправления",
      changesText: "Администратор оставил замечания. Исправьте существующую визитку и повторно отправьте её на проверку.",
      draftTitle: "У вас уже есть сохранённая визитка",
      draftText: "Продолжите оформление существующей визитки — повторная форма не создаётся.",
      suspendedTitle: "Визитка временно заблокирована",
      suspendedText: "Подробности доступны в уведомлениях личного кабинета.",
      notifications: "Открыть уведомления",
      dashboard: "В личный кабинет",
      open: "Открыть визитку",
      edit: "Изменить визитку"
    },
    tj: {
      checking: "Варақаи шуморо месанҷем…",
      pendingTitle: "Варақаи шумо дар санҷиш аст",
      pendingText: "Маълумот нигоҳ дошта шуд. Пас аз қарори маъмур огоҳинома дар ҳисоби шахсӣ пайдо мешавад.",
      approvedTitle: "Шумо аллакай варақаи тасдиқшуда доред",
      approvedText: "Варақаи нав сохтан лозим нест. Варақаи тайёрро кушоед ё онро таҳрир кунед.",
      rejectedTitle: "Варақа рад карда шуд",
      rejectedText: "Огоҳиномаро кушоед, сабабро бинед ва варақаи мавҷударо ислоҳ кунед.",
      changesTitle: "Ислоҳ талаб мешавад",
      changesText: "Маъмур шарҳ гузошт. Варақаро ислоҳ карда, дубора ба санҷиш фиристед.",
      draftTitle: "Шумо аллакай варақаи нигоҳдошташуда доред",
      draftText: "Ороиши варақаи мавҷударо идома диҳед — шакли нав сохта намешавад.",
      suspendedTitle: "Варақа муваққатан баста шудааст",
      suspendedText: "Тафсилот дар огоҳиномаҳои ҳисоби шахсӣ дастрас аст.",
      notifications: "Кушодани огоҳиномаҳо",
      dashboard: "Ба ҳисоби шахсӣ",
      open: "Кушодани варақа",
      edit: "Таҳрири варақа"
    },
    en: {
      checking: "Checking your card…",
      pendingTitle: "Your card is under review",
      pendingText: "Your data is saved. A notification will appear in your dashboard after the administrator decides.",
      approvedTitle: "You already have an approved card",
      approvedText: "There is no need to create another card. Open your existing card or edit it.",
      rejectedTitle: "Card rejected",
      rejectedText: "Open notifications, review the reason and correct your existing card.",
      changesTitle: "Changes are required",
      changesText: "The administrator left comments. Correct the existing card and submit it again.",
      draftTitle: "You already have a saved card",
      draftText: "Continue your existing card — a second form will not be created.",
      suspendedTitle: "Card temporarily suspended",
      suspendedText: "Details are available in your dashboard notifications.",
      notifications: "Open notifications",
      dashboard: "Go to dashboard",
      open: "Open card",
      edit: "Edit card"
    }
  }[language];

  if (checkingCard) {
    return (
      <main className="builder-page card-status-page">
        <section className="card-status-panel">
          <span className="card-status-icon"><ShieldCheck size={30} /></span>
          <h1>{statusCopy.checking}</h1>
        </section>
      </main>
    );
  }

  if (inside && (!existing || ["pending", "suspended"].includes(existing.reviewStatus ?? "")))
    return <Navigate to="/telegram/" replace />;

  if (shouldShowStatus && statusCard) {
    const status = statusCard.reviewStatus;
    const title =
      status === "pending" ? statusCopy.pendingTitle :
      status === "approved" ? statusCopy.approvedTitle :
      status === "rejected" ? statusCopy.rejectedTitle :
      status === "changes_requested" ? statusCopy.changesTitle :
      status === "suspended" ? statusCopy.suspendedTitle :
      statusCopy.draftTitle;
    const text =
      status === "pending" ? statusCopy.pendingText :
      status === "approved" ? statusCopy.approvedText :
      status === "rejected" ? statusCopy.rejectedText :
      status === "changes_requested" ? statusCopy.changesText :
      status === "suspended" ? statusCopy.suspendedText :
      statusCopy.draftText;
    const canEdit = status !== "pending" && status !== "suspended";
    return (
      <main className="builder-page card-status-page">
        <section className={`card-status-panel card-status-${status}`}>
          <span className="card-status-icon"><ShieldCheck size={30} /></span>
          <span className="section-label">
            {status === "pending"
              ? (language === "ru" ? "НА ПРОВЕРКЕ" : language === "tj" ? "ДАР САНҶИШ" : "UNDER REVIEW")
              : "VIZORA.TJ"}
          </span>
          <h1>{title}</h1>
          <p>{text}</p>
          <div className="card-status-actions">
            {status === "approved" && (
              <Link to={`/${statusCard.slug}`} className="button button-primary">
                {statusCopy.open}
              </Link>
            )}
            {canEdit && (
              <Link to={`/create?edit=${statusCard.id}`} className="button button-secondary">
                {statusCopy.edit}
              </Link>
            )}
            {(status === "pending" || status === "rejected" || status === "changes_requested" || status === "suspended") && (
              <Link to="/notifications" className="button button-secondary">
                {statusCopy.notifications}
              </Link>
            )}
            <Link to="/dashboard" className="button button-ghost">
              {statusCopy.dashboard}
            </Link>
            <Link to="/directory?publish=specialist" className="button button-secondary">
              {language === "ru" ? "Добавить в специалисты" : language === "tj" ? "Ба мутахассисон илова кардан" : "Add to specialists"}
            </Link>
            <Link to="/" className="button button-ghost">
              {language === "ru" ? "Главная" : language === "tj" ? "Саҳифаи асосӣ" : "Home"}
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const update = <K extends keyof CardDraft>(key: K, value: CardDraft[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const updateName = (value: string) => {
    setForm((current) => ({
      ...current,
      fullName: value,
      slug: slugTouched ? current.slug : createSlug(value)
    }));
    setErrors((current) => ({
      ...current,
      fullName: undefined,
      slug: undefined
    }));
  };

  const handleImage = async (
    event: ChangeEvent<HTMLInputElement>,
    field: "photo" | "companyLogo"
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrors((current) => ({ ...current, [field]: builderCopy.invalidImage }));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrors((current) => ({ ...current, [field]: t("photoLarge") }));
      return;
    }
    try {
      update(field, await compressImage(file));
    } catch {
      setErrors((current) => ({
        ...current,
        [field]: builderCopy.imageFailed
      }));
    }
  };

  const validate = () => {
    const next: FormErrors = {};
    if (!form.fullName.trim()) next.fullName = t("required");
    else if (!NAME_PATTERN.test(form.fullName.trim())) next.fullName = builderCopy.invalidName;
    if (!form.position.trim()) next.position = t("required");
    else if ((form.position.match(/\p{L}/gu) ?? []).length < 2) next.position = builderCopy.invalidPosition;
    if (!form.organization.trim()) next.organization = t("required");
    else if ((form.organization.match(/[\p{L}\d]/gu) ?? []).length < 2) next.organization = builderCopy.invalidOrganization;
    if (!form.phone.trim()) next.phone = t("required");
    else if (!isValidTajikPhone(form.phone)) next.phone = builderCopy.invalidPhone;
    if (form.secondPhone && !isValidTajikPhone(form.secondPhone)) next.secondPhone = builderCopy.invalidPhone;
    if (form.whatsapp && !isValidTajikPhone(form.whatsapp)) next.whatsapp = builderCopy.invalidPhone;
    if (!form.slug.trim()) {
      next.slug = t("required");
    } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) {
      next.slug = t("slugHint");
    } else {
      const duplicate = cardRepository.getBySlug(form.slug);
      if (duplicate && duplicate.id !== existing?.id) next.slug = t("slugTaken");
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      next.email = t("invalidEmail");
    }
    if (form.website && !isValidWebsite(form.website)) next.website = builderCopy.invalidWebsite;
    if (form.address && form.address.trim().length < 5) next.address = builderCopy.invalidAddress;
    (["telegram", "instagram", "facebook", "tiktok"] as const).forEach((network) => {
      const value = form[network].trim();
      if (network === "tiktok") {
        if (value && !tiktokHandle(value)) next.tiktok = builderCopy.tiktokHint;
        return;
      }
      if (!value || SOCIAL_PATTERN.test(value)) return;
      if (network === "telegram" && TELEGRAM_PHONE_PATTERN.test(value)) return;
      next[network] = network === "telegram" ? builderCopy.telegramHint : builderCopy.invalidSocial;
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) {
      requestAnimationFrame(() =>
        document
          .querySelector(".form-error")
          ?.closest("label")
          ?.scrollIntoView({ behavior: "smooth", block: "center" })
      );
      return;
    }
    setSaving(true);
    setSubmitError("");
    try {
      const card = await cardRepository.save({ ...form, tiktok: tiktokHandle(form.tiktok) }, existing?.id);
      if (existing && ["changes_requested", "rejected"].includes(existing.reviewStatus ?? "")) {
        const result = await cardRepository.requestPublication(card.id);
        if (inside && !result.ok) throw new Error(result.message);
        navigate(inside ? "/telegram/" : result.ok ? "/dashboard" : `/${card.slug}`);
      } else if (!existing) {
        const remoteCards = await cardRepository.listRemote();
        const remoteCard = remoteCards.find((item) => item.slug === card.slug) ?? card;
        if (selectedPlan === "promo") {
          await promoRepository.claim(remoteCard.id);
          navigate("/dashboard");
        } else {
          navigate("/payment?plan=personal");
        }
      } else {
        navigate(inside ? "/telegram/" : `/${card.slug}`);
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : (language === "ru" ? "Не удалось продолжить. Попробуйте ещё раз." : language === "tj" ? "Идома додан муяссар нашуд. Боз кӯшиш кунед." : "Could not continue. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  const templates: Array<{
    id: CardTemplate;
    title: string;
    detail: string;
  }> = language === "tj"
    ? [
        { id: "executive", title: "Расмӣ", detail: "Қисми болоии торик ва мавҷи нарм" },
        { id: "minimal", title: "Технологӣ", detail: "Услуби торик бо рангҳои неонӣ" },
        { id: "creative", title: "Меъморӣ", detail: "Услуби равшан бо хати фирмавӣ" }
      ]
    : language === "en"
      ? [
          { id: "executive", title: "Executive", detail: "Dark header with a smooth wave" },
          { id: "minimal", title: "Technology", detail: "Dark style with neon accents" },
          { id: "creative", title: "Architectural", detail: "Light style with a brand stripe" }
        ]
      : [
          { id: "executive", title: "Деловой", detail: "Тёмный верх и плавная волна" },
          { id: "minimal", title: "Технологичный", detail: "Тёмный неоновый стиль" },
          { id: "creative", title: "Архитектурный", detail: "Светлый стиль с фирменной полосой" }
        ];

  return (
    <main className="builder-page pb-20">
      <section className="builder-header">
        <div className="site-container py-10 md:py-14">
          <Link to={inside ? "/telegram/" : "/dashboard"} className="back-link">
            <ArrowLeft size={17} /> {t("dashboard")}
          </Link>
          <div className="mt-6 max-w-2xl">
            <span className="section-label">{t("builderEyebrow")}</span>
            <h1 className="page-title">
              {existing ? t("editTitle") : t("builderTitle")}
            </h1>
            <p className="page-copy">{t("builderText")}</p>
          </div>
        </div>
      </section>

      <nav className="site-container builder-flow" aria-label={language === "ru" ? "Этапы публикации визитки" : language === "tj" ? "Марҳилаҳои нашри варақа" : "Card publication steps"}>
        {(existing ? builderCopy.flow.slice(0, 3) : builderCopy.flow).map((label, index) => (
          <a key={label} className={index < 3 ? "active" : ""} href={index === 0 ? "#card-details" : index === 1 ? "#card-design" : index === 2 ? "#card-preview" : index === 3 ? "#payment-next" : "#payment-next"}>
            <span>{index + 1}</span><strong>{label}</strong>
          </a>
        ))}
      </nav>

      <div className="site-container mt-8 grid items-start gap-8 xl:grid-cols-[minmax(0,1.08fr)_minmax(400px,.92fr)]">
        <form onSubmit={submit} className="grid gap-6" noValidate>
          <section className="form-section" id="card-details">
            <div className="form-section-title">
              <span><UserRound size={19} /></span>
              <div><h2>{t("formProfile")}</h2><p>{builderCopy.profileHint}</p></div>
            </div>

            <div className="photo-upload">
              <div className="photo-upload-preview">
                {form.photo ? (
                  <img src={form.photo} alt="" />
                ) : (
                  <Camera size={25} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{t("photo")}</p>
                <p className="form-hint mt-1">{t("imageHint")}</p>
                {errors.photo && <p className="form-error mt-1">{errors.photo}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="button button-secondary !min-h-9 !px-3 !text-xs"
                    onClick={() => fileInput.current?.click()}
                  >
                    <ImagePlus size={16} /> {t("uploadPhoto")}
                  </button>
                  {form.photo && (
                    <button
                      type="button"
                      className="button button-ghost !min-h-9 !px-3 !text-xs text-red-600"
                      onClick={() => update("photo", "")}
                    >
                      <Trash2 size={15} /> {t("delete")}
                    </button>
                  )}
                </div>
                <input
                  ref={fileInput}
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => handleImage(event, "photo")}
                />
              </div>
            </div>

            <div className="photo-upload company-logo-upload">
              <div className="photo-upload-preview">
                {form.companyLogo ? (
                  <img src={form.companyLogo} alt="" />
                ) : (
                  <Building2 size={25} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{builderCopy.companyLogo}</p>
                <p className="form-hint mt-1">{builderCopy.companyLogoHint}</p>
                {errors.companyLogo && <p className="form-error mt-1">{errors.companyLogo}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="button button-secondary !min-h-9 !px-3 !text-xs"
                    onClick={() => logoInput.current?.click()}
                  >
                    <ImagePlus size={16} /> {builderCopy.uploadLogo}
                  </button>
                  {form.companyLogo && (
                    <button
                      type="button"
                      className="button button-ghost !min-h-9 !px-3 !text-xs text-red-600"
                      onClick={() => update("companyLogo", "")}
                    >
                      <Trash2 size={15} /> {t("delete")}
                    </button>
                  )}
                </div>
                <input
                  ref={logoInput}
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => handleImage(event, "companyLogo")}
                />
              </div>
            </div>

            <div className="form-grid">
              <Field
                label={`${t("fullName")} *`}
                icon={<UserRound size={16} />}
                error={errors.fullName}
              >
                <input
                  className="form-input"
                  value={form.fullName}
                  onChange={(event) => updateName(event.target.value)}
                  placeholder={builderCopy.namePlaceholder}
                  autoComplete="name"
                />
              </Field>
              <Field
                label={`${t("position")} *`}
                icon={<BriefcaseBusiness size={16} />}
                error={errors.position}
              >
                <input
                  className="form-input"
                  value={form.position}
                  onChange={(event) => update("position", event.target.value)}
                  placeholder={builderCopy.positionPlaceholder}
                />
              </Field>
              <Field
                label={`${t("organization")} *`}
                icon={<Building2 size={16} />}
                error={errors.organization}
              >
                <input
                  className="form-input"
                  value={form.organization}
                  onChange={(event) => update("organization", event.target.value)}
                  placeholder={builderCopy.companyPlaceholder}
                />
              </Field>
              <Field
                label={t("slug")}
                icon={<Link2 size={16} />}
                error={errors.slug}
                hint={t("slugHint")}
              >
                <div className="slug-input">
                  <span>vizora.tj/</span>
                  <input
                    value={form.slug}
                    onChange={(event) => {
                      setSlugTouched(true);
                      update("slug", createSlug(event.target.value));
                    }}
                    placeholder="firuz"
                    autoCapitalize="none"
                  />
                </div>
              </Field>
            </div>
            <Field label={t("description")} icon={<AtSign size={16} />}>
              <textarea
                className="form-input min-h-28 resize-y"
                value={form.description}
                maxLength={240}
                onChange={(event) => update("description", event.target.value)}
                placeholder={builderCopy.descriptionPlaceholder}
              />
              <span className="form-counter">{form.description.length}/240</span>
            </Field>
            <details className="card-translations" open={Object.keys(form.translations ?? {}).length > 0}>
              <summary>{translationCopy.title}</summary>
              <p className="card-translations-hint">{translationCopy.hint}</p>
              {(["ru", "tj", "en"] as Language[]).filter((lang) => lang !== form.language).map((lang) => (
                <div key={lang} className="card-translation-block">
                  <p className="form-label mb-2">{lang === "ru" ? "Русский" : lang === "tj" ? "Тоҷикӣ" : "English"}</p>
                  <div className="form-grid">
                    <input className="form-input" placeholder={translationCopy.name} value={form.translations?.[lang]?.fullName ?? ""} onChange={(event) => updateTranslation(lang, "fullName", event.target.value)} />
                    <input className="form-input" placeholder={translationCopy.position} value={form.translations?.[lang]?.position ?? ""} onChange={(event) => updateTranslation(lang, "position", event.target.value)} />
                    <input className="form-input" placeholder={translationCopy.organization} value={form.translations?.[lang]?.organization ?? ""} onChange={(event) => updateTranslation(lang, "organization", event.target.value)} />
                  </div>
                  <textarea className="form-input mt-3 min-h-20 resize-y" placeholder={translationCopy.description} maxLength={240} value={form.translations?.[lang]?.description ?? ""} onChange={(event) => updateTranslation(lang, "description", event.target.value)} />
                </div>
              ))}
            </details>
          </section>

          <section className="form-section" id="card-contacts">
            <div className="form-section-title">
              <span><Phone size={19} /></span>
              <div><h2>{t("formContacts")}</h2><p>{builderCopy.contactsHint}</p></div>
            </div>
            <TelegramPhone fill={value => update("phone", normalizePhoneInput(value))} />
            <div className="form-grid">
              <Field
                label={`${t("phone")} *`}
                icon={<Phone size={16} />}
                error={errors.phone}
              >
                <input
                  className="form-input"
                  type="tel"
                  inputMode="tel"
                  value={form.phone}
                  onChange={(event) => update("phone", normalizePhoneInput(event.target.value))}
                  placeholder="+992 00 000 00 00"
                  autoComplete="tel"
                />
              </Field>
              <Field label={t("secondPhone")} icon={<Phone size={16} />} error={errors.secondPhone}>
                <input
                  className="form-input"
                  type="tel"
                  inputMode="tel"
                  value={form.secondPhone}
                  onChange={(event) => update("secondPhone", normalizePhoneInput(event.target.value))}
                  placeholder="+992 00 000 00 00"
                />
              </Field>
              <Field label={t("whatsapp")} icon={<WhatsAppIcon size={16} />} error={errors.whatsapp}>
                <input
                  className="form-input"
                  type="tel"
                  inputMode="tel"
                  value={form.whatsapp}
                  onChange={(event) => update("whatsapp", normalizePhoneInput(event.target.value))}
                  placeholder="+992000000000"
                />
              </Field>
              <Field label={t("email")} icon={<Mail size={16} />} error={errors.email}>
                <input
                  className="form-input"
                  type="email"
                  value={form.email}
                  onChange={(event) => update("email", event.target.value)}
                  placeholder="name@company.tj"
                  autoComplete="email"
                />
              </Field>
              <Field label={t("address")} icon={<MapPin size={16} />} error={errors.address}>
                <input
                  className="form-input"
                  value={form.address}
                  onChange={(event) => update("address", event.target.value)}
                  placeholder={builderCopy.addressPlaceholder}
                  autoComplete="street-address"
                />
              </Field>
              <Field label={t("website")} icon={<Globe2 size={16} />} error={errors.website}>
                <input
                  className="form-input"
                  type="url"
                  value={form.website}
                  onChange={(event) => update("website", event.target.value)}
                  placeholder="https://example.tj"
                  autoCapitalize="none"
                />
              </Field>
            </div>
          </section>

          <section className="form-section" id="card-social">
            <div className="form-section-title">
              <span><MessageCircle size={19} /></span>
              <div><h2>{t("formSocial")}</h2><p>{builderCopy.socialHint}</p></div>
            </div>
            <div className="form-grid">
              {(["telegram", "instagram", "facebook", "tiktok"] as const).map((network) => (
                <Field
                  key={network}
                  label={t(network)}
                  icon={network === "tiktok" ? <TikTokIcon size={17} /> : <AtSign size={16} />}
                  error={errors[network]}
                  hint={network === "facebook" ? builderCopy.facebookHint : network === "telegram" ? builderCopy.telegramHint : network === "tiktok" ? builderCopy.tiktokHint : undefined}
                >
                  <input
                    className="form-input"
                    value={form[network]}
                    onChange={(event) => update(network, event.target.value.replace(/\s+/g, ""))}
                    placeholder={network === "telegram" ? "@ivan_ivanov / " + TELEGRAM_PHONE_EXAMPLE : network === "instagram" ? "@ivan_ivanov или instagram.com/ivan_ivanov" : network === "tiktok" ? "@ivan_ivanov" : FACEBOOK_USERNAME_EXAMPLE}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                </Field>
              ))}
            </div>
            <details className="card-translations social-help">
              <summary>{socialHelpCopy.title}</summary>
              <ul>
                {socialHelpCopy.items.map(([name, text]) => (
                  <li key={name}><strong>{name}:</strong> {text}</li>
                ))}
              </ul>
              <p className="card-translations-hint">{socialHelpCopy.note}</p>
            </details>
          </section>

          <section className="form-section" id="card-design">
            <div className="form-section-title">
              <span><Palette size={19} /></span>
              <div><h2>{t("formDesign")}</h2><p>{builderCopy.designHint}</p></div>
            </div>
            <div className="grid gap-7">
              <div>
                <p className="form-label mb-3"><Globe2 size={16} /> {t("cardLanguage")}</p>
                <div className="segmented-control">
                  {(["ru", "tj", "en"] as Language[]).map((language) => (
                    <button
                      type="button"
                      key={language}
                      className={form.language === language ? "active" : ""}
                      onClick={() => {
                        update("language", language);
                        setLanguage(language);
                      }}
                    >
                      {language === "ru" ? "Русский" : language === "tj" ? "Тоҷикӣ" : "English"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="form-label mb-3"><Palette size={16} /> {t("colorTheme")}</p>
                <div className="theme-picker">
                  {(Object.keys(themeColors) as CardTheme[]).map((theme) => (
                    <button
                      type="button"
                      key={theme}
                      onClick={() => update("theme", theme)}
                      className={form.theme === theme ? "active" : ""}
                      aria-label={themeColors[theme].label}
                      title={themeColors[theme].label}
                    >
                      <span style={{ backgroundColor: themeColors[theme].accent }} />
                      {form.theme === theme && <Check size={14} />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="form-label mb-3"><BriefcaseBusiness size={16} /> {t("template")}</p>
                <div className="template-picker">
                  {templates.map((template) => (
                    <button
                      type="button"
                      key={template.id}
                      onClick={() => update("template", template.id)}
                      className={form.template === template.id ? "active" : ""}
                    >
                      <span className={`template-thumbnail template-${template.id}`}>
                        <i /><b /><em />
                      </span>
                      <span><strong>{template.title}</strong><small>{template.detail}</small></span>
                      {form.template === template.id && <Check size={17} />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {!existing && <section className="form-section builder-plan-section" id="payment-next">
            <div className="form-section-title"><span><CreditCard size={19} /></span><div><h2>{language === "ru" ? "Выберите тариф" : language === "tj" ? "Тарофаро интихоб кунед" : "Choose a plan"}</h2><p>{language === "ru" ? "После сохранения откроется следующий нужный шаг" : language === "tj" ? "Пас аз нигоҳдорӣ қадами навбатӣ кушода мешавад" : "The correct next step opens after saving"}</p></div></div>
            <div className="builder-plan-grid">
              {promo?.eligible && !promo.hasEntitlement && promo.remaining > 0 && <button type="button" className={`builder-plan-card promo${selectedPlan === "promo" ? " active" : ""}`} onClick={() => setSelectedPlan("promo")}><Gift size={20} /><span><strong>{language === "ru" ? "Стартовая акция" : language === "tj" ? "Иқдоми оғоз" : "Launch offer"}</strong><small>{language === "ru" ? `Бесплатно на 1 год · осталось ${promo.remaining}` : language === "tj" ? `1 сол ройгон · ${promo.remaining} ҷой монд` : `Free for 1 year · ${promo.remaining} left`}</small></span><b>0</b></button>}
              <button type="button" className={`builder-plan-card${selectedPlan === "personal" ? " active" : ""}`} onClick={() => setSelectedPlan("personal")}><ShieldCheck size={20} /><span><strong>{language === "ru" ? "Личная визитка" : language === "tj" ? "Варақаи шахсӣ" : "Personal card"}</strong><small>{language === "ru" ? "Оплата после сохранения" : language === "tj" ? "Пардохт пас аз нигоҳдорӣ" : "Payment after saving"}</small></span><b>{personalPrice()}</b></button>
            </div>
          </section>}
          {submitError && <div className="auth-message" role="alert">{submitError}</div>}
          <button type="submit" className="button button-primary button-large w-full" disabled={saving}>
            <Save size={19} />
            {saving ? builderCopy.saving : existing && ["changes_requested", "rejected"].includes(existing.reviewStatus ?? "") ? builderCopy.resubmit : existing ? t("updateCard") : builderCopy.saveContinue}
            <ArrowRight size={19} />
          </button>
        </form>

        <aside className="preview-column" id="card-preview">
          <div className="preview-heading">
            <span className="live-dot" />
            {t("livePreview")}
          </div>
          <div className="preview-device">
            <div className="preview-device-bar"><i /><i /><i /></div>
            <CardPreview card={form} />
          </div>
          <p className="mt-4 text-center text-xs leading-5 text-[var(--muted)]">
            {builderCopy.previewHint}
          </p>
        </aside>
      </div>
    </main>
  );
}

