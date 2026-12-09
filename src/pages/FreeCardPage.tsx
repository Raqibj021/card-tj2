import { ArrowLeft, ArrowRight, Camera, Check, ChevronLeft, ChevronRight, Eye, EyeOff, MapPin, Phone, Sparkles, UserPlus } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ChangeEvent, type KeyboardEvent, type PointerEvent } from "react";
import { useSearchParams } from "react-router";
import BrandLogo from "../components/BrandLogo";
import WhatsAppIcon from "../components/icons/WhatsAppIcon";
import { useApp } from "../context/AppContext";
import FreeCover from "../components/FreeCover";
import { freeCardDesigns } from "../lib/freeCardDesigns";
import SocialAuthButtons from "../components/SocialAuthButtons";
import { useAuth } from "../context/AuthContext";
import { isUnreliableMail, unreliableMailNotice } from "../lib/mailDomains";
import { inviteRepository } from "../lib/inviteRepository";
import { authRedirectUrl } from "../lib/siteUrl";
import { supabase } from "../lib/supabase";
import { promoRepository } from "../lib/promoRepository";
import "./FreeCardPage.css";

type Lang = "tj" | "ru" | "en";

/* ---------- flags & brand icons (inline SVG, no emoji) ---------- */
export const Flag = ({ code }: { code: Lang }) =>
  code === "tj" ? (
    <svg viewBox="0 0 30 20" aria-hidden><rect width="30" height="20" fill="#fff" /><rect width="30" height="6" fill="#cc0000" /><rect y="14" width="30" height="6" fill="#006600" /><path d="M12.6 11.2h4.8l-.4-1.6-1 .7-.6-1.5-.6 1.5-1-.7z" fill="#f8c300" /><g fill="#f8c300">{[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = Math.PI * (0.95 - i * 0.15); return <circle key={i} cx={15 + Math.cos(a) * 4.2} cy={10.6 - Math.sin(a) * 3.4} r=".5" />; })}</g></svg>
  ) : code === "ru" ? (
    <svg viewBox="0 0 30 20" aria-hidden><rect width="30" height="20" fill="#fff" /><rect y="6.67" width="30" height="6.67" fill="#0039a6" /><rect y="13.33" width="30" height="6.67" fill="#d52b1e" /></svg>
  ) : (
    <svg viewBox="0 0 60 40" aria-hidden><rect width="60" height="40" fill="#012169" /><path d="M0 0l60 40M60 0L0 40" stroke="#fff" strokeWidth="8" /><path d="M0 0l60 40M60 0L0 40" stroke="#c8102e" strokeWidth="3" /><path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="12" /><path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="7" /></svg>
  );

export const TelegramIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="12" fill="#29a9eb" /><path d="M5.4 11.7l11.2-4.3c.5-.2 1 .1.8.9l-1.9 9c-.1.6-.5.8-1 .5l-2.9-2.1-1.4 1.3c-.2.2-.3.3-.6.3l.2-3 5.4-4.9c.2-.2 0-.3-.3-.1l-6.7 4.2-2.9-.9c-.6-.2-.6-.6.1-.9z" fill="#fff" /></svg>
);
export const InstagramIcon = ({ size = 20 }: { size?: number }) => {
  const gid = `ig${useId().replace(/:/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <defs><radialGradient id={gid} cx="30%" cy="107%" r="150%"><stop offset="0" stopColor="#fdf497" /><stop offset=".05" stopColor="#fdf497" /><stop offset=".45" stopColor="#fd5949" /><stop offset=".6" stopColor="#d6249f" /><stop offset=".9" stopColor="#285aeb" /></radialGradient></defs>
      <rect width="24" height="24" rx="6" fill={`url(#${gid})`} /><rect x="5" y="5" width="14" height="14" rx="4.2" fill="none" stroke="#fff" strokeWidth="2" /><circle cx="12" cy="12" r="3.3" fill="none" stroke="#fff" strokeWidth="2" /><circle cx="16.3" cy="7.7" r="1.1" fill="#fff" />
    </svg>
  );
};

/* ---------- copy ---------- */
export const copy = {
  tj: {
    badgeAfter: "Ҳамагӣ 1 дақиқа", heroTitleAfter: "Визиткаи электронии худро созед", badge: "Ройгон · 1 дақиқа", gift: "🎁 Ба 50 нафари аввал — корти NFC тӯҳфа!", heroTitle: "Визиткаи электронии худро ройгон гиред",
    heroText: "Тарҳи дӯстдоштаатонро интихоб кунед, чанд саволро ҷавоб диҳед — мо визиткаро месозем ва ба каталоги мутахассисон илова мекунем.",
    start: "Оғоз кардан", next: "Давом", back: "Бозгашт", skip: "Гузарондан", send: "Визиткаро гирифтан", sending: "Фиристода мешавад…",
    swipe: "Тарҳро варақ занед",
    photo: "Акс илова кунед", photoChange: "Акси дигар", photoRemove: "Нест кардан", save: "Нигоҳ доштани тамос", call: "Занг", kicker: "ВИЗИТКАИ ЭЛЕКТРОНӢ", 
    steps: [
      { q: "Шиносоӣ кунем! Номи шумо чист?", hint: "Ном ва насаб, тавре ки дар визитка бошад", ph: "Масалан: Фарҳод Каримов" },
      { q: "Акси худро илова кунед 📷", hint: "Визитка бо акс бештар бовар ба вуҷуд меорад. Ихтиёрӣ", ph: "" },
      { q: "Шумо чӣ кор мекунед?", hint: "Касбро интихоб кунед ё нависед", ph: "Касби худро нависед" },
      { q: "Дар кадом шаҳр кор мекунед?", hint: "Мизоҷон шуморо дар каталог бо шаҳр меёбанд", ph: "Шаҳри дигар" },
      { q: "Рақами телефон", hint: "Мизоҷон бо як ламс ба шумо занг мезананд", ph: "90 000 00 00" },
      { q: "Шабакаҳои иҷтимоӣ", hint: "Ихтиёрӣ — метавонед гузаронед", ph: "" },
      { q: "Охирин қадам ✨", hint: "Як-ду ҷумла дар бораи кор ва хизматҳоятон (ихтиёрӣ)", ph: "Масалан: Таъмири хона ва офис, 8 сол таҷриба" },
      { q: "Ҳисоби шахсии худро созед 🔐", hint: "Почта ва рамз — то визитка дарҳол дар утоқи шахсии шумо бошад", ph: "name@example.com" }
    ],
    professions: ["Сартарош", "Ронанда", "Устои таъмир", "Духтур", "Муаллим", "Ҳуқуқшинос", "Дизайнер", "Фурӯшанда", "Барномасоз", "Тарҷумон", "Ошпаз", "Мушовир"],
    cities: ["Душанбе", "Хуҷанд", "Бохтар", "Кӯлоб", "Истаравшан", "Панҷакент", "Хоруғ", "Турсунзода", "Ваҳдат", "Ҳисор"],
    waSame: "WhatsApp ҳам дар ҳамин рақам", waOther: "Рақами WhatsApp",
    tgNick: "@ник", tgPhone: "Рақам", tgSame: "Telegram дар ҳамин рақам",
    consent: "Розӣ ҳастам, ки визиткаи ман дар сайти vizora.tj ва каталоги мутахассисон ҷойгир карда шавад",
    previewName: "Номи шумо", previewRole: "Касби шумо",
    doneTitle: "Офарин! Дархост қабул шуд 🎉", doneText: "Мо визиткаи шуморо бо тарҳи интихобкардаатон омода мекунем ва пайвандро ба WhatsApp мефиристем. Одатан то 24 соат.",
    doneMore: "То визиткаатон омода мешавад — як кори хуб кунед 😉", share: "Ба 3 дӯст фиристед", shareSub: "Бигзор онҳо ҳам ройгон гиранд", follow: "Ба Instagram обуна шавед", followSub: "Аввалин шуда навигариҳоро бинед", or: "ё", shareText: "Визиткаи электронии ройгон дар Vizora гир: ",
    passwordPh: "Рамз — на камтар аз 8 аломат", accountNote: "Утоқи шахсӣ ва визитка якҷоя сохта мешаванд.", haveAccount: "Аллакай ҳисоб доред?", enter: "Ворид шавед", codeTitle: "Почтаро тасдиқ кунед", codeText: "Рамзи шашрақамаро фиристодем ба", codeConfirm: "Тасдиқ", codeResend: "Рамзро дубора фиристед", codeChange: "Почтаи дигар", doneAccount: "Утоқи шахсии шумо омода аст — визитка пас аз тасдиқ дар ҳамон ҷо пайдо мешавад.",
    errors: { bad_email: "Почтаи электронии дурустро нависед", bad_password: "Рамз бояд на камтар аз 8 аломат бошад", email_taken: "Ин почта аллакай сабт шудааст — ворид шавед", bad_code: "Рамз нодуруст аст ё муҳлаташ гузашт", bad_name: "Лутфан ном ва насабро пурра нависед", bad_phone: "Рақам бояд 9 рақам бошад: 90 000 00 00", bad_whatsapp: "Рақами WhatsApp нодуруст аст", too_many_requests: "Аз ин рақам аллакай дархост фиристода шудааст", consent_required: "Лутфан розигиро қайд кунед", unknown: "Хатогӣ рӯй дод. Боз кӯшиш кунед ё ба WhatsApp нависед" }
  },
  ru: {
    badgeAfter: "Всего 1 минута", heroTitleAfter: "Создайте свою электронную визитку", badge: "Бесплатно · 1 минута", gift: "🎁 Первым 50 — NFC-карта в подарок!", heroTitle: "Получите электронную визитку бесплатно",
    heroText: "Выберите понравившийся дизайн, ответьте на пару вопросов — мы сделаем визитку и добавим вас в каталог специалистов.",
    start: "Начать", next: "Дальше", back: "Назад", skip: "Пропустить", send: "Получить визитку", sending: "Отправляем…",
    swipe: "Листайте дизайн",
    photo: "Добавить фото", photoChange: "Сменить фото", photoRemove: "Убрать", save: "Сохранить контакт", call: "Позвонить", kicker: "ЦИФРОВАЯ ВИЗИТКА", 
    steps: [
      { q: "Давайте знакомиться! Как вас зовут?", hint: "Имя и фамилия, как на визитке", ph: "Например: Фарход Каримов" },
      { q: "Добавьте своё фото 📷", hint: "Визитке с фото доверяют больше. Необязательно", ph: "" },
      { q: "Чем вы занимаетесь?", hint: "Выберите профессию или напишите свою", ph: "Напишите профессию" },
      { q: "В каком городе работаете?", hint: "Клиенты найдут вас в каталоге по городу", ph: "Другой город" },
      { q: "Номер телефона", hint: "Клиенты позвонят вам в одно касание", ph: "90 000 00 00" },
      { q: "Соцсети", hint: "Необязательно — можно пропустить", ph: "" },
      { q: "Последний шаг ✨", hint: "Пара слов о работе и услугах (необязательно)", ph: "Например: Ремонт квартир и офисов, опыт 8 лет" },
      { q: "Создайте личный кабинет 🔐", hint: "Почта и пароль — визитка сразу появится в вашем кабинете", ph: "name@example.com" }
    ],
    professions: ["Парикмахер", "Водитель", "Мастер ремонта", "Врач", "Учитель", "Юрист", "Дизайнер", "Продавец", "Программист", "Переводчик", "Повар", "Консультант"],
    cities: ["Душанбе", "Худжанд", "Бохтар", "Куляб", "Истаравшан", "Пенджикент", "Хорог", "Турсунзаде", "Вахдат", "Гиссар"],
    waSame: "WhatsApp на этом же номере", waOther: "Номер WhatsApp",
    tgNick: "@ник", tgPhone: "Номер", tgSame: "Telegram на этом же номере",
    consent: "Согласен(на) на размещение моей визитки на сайте vizora.tj и в каталоге специалистов",
    previewName: "Ваше имя", previewRole: "Ваша профессия",
    doneTitle: "Отлично! Заявка принята 🎉", doneText: "Мы подготовим визитку в выбранном дизайне и пришлём ссылку в WhatsApp. Обычно в течение 24 часов.",
    doneMore: "Пока готовим визитку — сделайте доброе дело 😉", share: "Отправьте 3 друзьям", shareSub: "Пусть тоже получат бесплатно", follow: "Подпишитесь в Instagram", followSub: "Узнавайте новости первыми", or: "или", shareText: "Получи бесплатную электронную визитку на Vizora: ",
    passwordPh: "Пароль — минимум 8 символов", accountNote: "Кабинет и визитка создаются одновременно.", haveAccount: "Уже есть аккаунт?", enter: "Войдите", codeTitle: "Подтвердите почту", codeText: "Шестизначный код отправлен на", codeConfirm: "Подтвердить", codeResend: "Отправить код ещё раз", codeChange: "Другая почта", doneAccount: "Личный кабинет уже готов — визитка появится в нём сразу после проверки.",
    errors: { bad_email: "Введите настоящую электронную почту", bad_password: "Пароль — минимум 8 символов", email_taken: "Эта почта уже зарегистрирована — войдите в кабинет", bad_code: "Код неверный или истёк", bad_name: "Пожалуйста, укажите имя и фамилию полностью", bad_phone: "Номер должен быть из 9 цифр: 90 000 00 00", bad_whatsapp: "Номер WhatsApp указан неверно", too_many_requests: "С этого номера заявка уже отправлена", consent_required: "Пожалуйста, отметьте согласие", unknown: "Что-то пошло не так. Попробуйте ещё раз или напишите в WhatsApp" }
  },
  en: {
    badgeAfter: "Just 1 minute", heroTitleAfter: "Create your digital business card", badge: "Free · 1 minute", gift: "🎁 First 50 get a free NFC card!", heroTitle: "Get your digital business card for free",
    heroText: "Pick a design you love, answer a few questions — we will build your card and add you to the Vizora specialists directory.",
    start: "Get started", next: "Next", back: "Back", skip: "Skip", send: "Get my card", sending: "Sending…",
    swipe: "Swipe designs",
    photo: "Add photo", photoChange: "Change photo", photoRemove: "Remove", save: "Save contact", call: "Call", kicker: "DIGITAL CARD", 
    steps: [
      { q: "Nice to meet you! What's your name?", hint: "First and last name, as on the card", ph: "e.g. Farhod Karimov" },
      { q: "Add your photo 📷", hint: "People trust cards with a photo more. Optional", ph: "" },
      { q: "What do you do?", hint: "Pick a profession or type your own", ph: "Type your profession" },
      { q: "Which city do you work in?", hint: "Clients find you in the directory by city", ph: "Other city" },
      { q: "Phone number", hint: "Clients call you with one tap", ph: "90 000 00 00" },
      { q: "Social media", hint: "Optional — you can skip", ph: "" },
      { q: "Last step ✨", hint: "A sentence about your work and services (optional)", ph: "e.g. Home and office repairs, 8 years of experience" },
      { q: "Create your account 🔐", hint: "Email and password, so the card lands in your own cabinet", ph: "name@example.com" }
    ],
    professions: ["Barber", "Driver", "Repair master", "Doctor", "Teacher", "Lawyer", "Designer", "Sales", "Developer", "Translator", "Chef", "Consultant"],
    cities: ["Dushanbe", "Khujand", "Bokhtar", "Kulob", "Istaravshan", "Panjakent", "Khorog", "Tursunzoda", "Vahdat", "Hisor"],
    waSame: "WhatsApp on the same number", waOther: "WhatsApp number",
    tgNick: "@username", tgPhone: "Number", tgSame: "Telegram on the same number",
    consent: "I agree to publish my card on vizora.tj and in the specialists directory",
    previewName: "Your name", previewRole: "Your profession",
    doneTitle: "Great! Request received 🎉", doneText: "We will prepare your card in the design you chose and send the link to your WhatsApp, usually within 24 hours.",
    doneMore: "While we prepare your card — do one good thing 😉", share: "Send to 3 friends", shareSub: "Let them get one free too", follow: "Follow us on Instagram", followSub: "Be the first to see news", or: "or", shareText: "Get a free digital business card on Vizora: ",
    passwordPh: "Password — at least 8 characters", accountNote: "The cabinet and the card are created together.", haveAccount: "Already have an account?", enter: "Sign in", codeTitle: "Confirm your email", codeText: "A six-digit code went to", codeConfirm: "Confirm", codeResend: "Send the code again", codeChange: "Use another email", doneAccount: "Your cabinet is ready — the card appears there as soon as it is approved.",
    errors: { bad_email: "Enter a real email address", bad_password: "The password needs at least 8 characters", email_taken: "That email is already registered — sign in instead", bad_code: "The code is wrong or has expired", bad_name: "Please enter your full first and last name", bad_phone: "The number must have 9 digits: 90 000 00 00", bad_whatsapp: "The WhatsApp number is invalid", too_many_requests: "A request from this number was already sent", consent_required: "Please tick the consent box", unknown: "Something went wrong. Try again or message us on WhatsApp" }
  }
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const digits = (v: string) => v.replace(/\D/g, "").replace(/^992/, "").slice(0, 9);
const fmtPhone = (v: string) => { const d = digits(v); return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" "); };
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "✦";

export default function FreeCardPage() {
  const { language } = useApp();
  const [params] = useSearchParams();
  const [lang, setLang] = useState<Lang>(language === "ru" ? "ru" : language === "en" ? "en" : "tj");
  const t = copy[lang];
  const { user, refreshSession } = useAuth();
  const [step, setStep] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [code, setCode] = useState("");
  const [resendLeft, setResendLeft] = useState(0);
  const inviteId = useRef("");
  const [designIdx, setDesignIdx] = useState(0);
  const [form, setForm] = useState({ fullName: "", profession: "", city: "", phone: "", waSame: true, whatsapp: "", tgMode: "nick" as "nick" | "phone", telegram: "", tgSame: true, tgPhone: "", instagram: "", about: "", consent: true, photo: "", email: "", password: "" });
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const swipe = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [swiped, setSwiped] = useState(false);
  const [typing, setTyping] = useState(false);
  // Someone who is already signed in does not need the account step: their
  // request is tied to the account they are in.
  const total = t.steps.length - (user ? 1 : 0);
  const design = freeCardDesigns[designIdx];

  const [promoOn, setPromoOn] = useState(true);
  useEffect(() => { promoRepository.status().then((p) => setPromoOn(p.remaining > 0)).catch(() => undefined); }, []);
  useEffect(() => { document.title = lang === "tj" ? "Визиткаи ройгон — Vizora" : lang === "ru" ? "Бесплатная визитка — Vizora" : "Free business card — Vizora"; }, [lang]);
  useEffect(() => {
    setError("");
    const mobile = window.matchMedia("(max-width: 880px)").matches;
    window.setTimeout(() => {
      if (mobile) panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      else inputRef.current?.focus({ preventScroll: true });
    }, 120);
  }, [step]);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const go = (dir: number) => { setSwiped(true); setDesignIdx((i) => (i + dir + freeCardDesigns.length) % freeCardDesigns.length); };

  const onDown = (e: PointerEvent<HTMLDivElement>) => { swipe.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e: PointerEvent<HTMLDivElement>) => { if (swipe.current !== null) setDrag(e.clientX - swipe.current); };
  const onUp = () => { if (Math.abs(drag) > 45) go(drag < 0 ? 1 : -1); swipe.current = null; setDrag(0); };

  const tgDigits = digits(form.tgSame ? form.phone : form.tgPhone);
  const hasTelegram = form.tgMode === "nick" ? form.telegram.replace(/^@/, "").trim().length > 1 : tgDigits.length === 9;
  const telegramValue = form.tgMode === "nick" ? "@" + form.telegram.replace(/^@/, "").trim() : "+992" + tgDigits;

  const pickPhoto = () => fileRef.current?.click();
  const onPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const size = 360;
      const canvas = document.createElement("canvas");
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const side = Math.min(image.width, image.height);
      ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      set("photo", canvas.toDataURL("image/jpeg", 0.82));
      URL.revokeObjectURL(url);
    };
    image.src = url;
  };

  const canNext = useMemo(() => {
    switch (step) {
      case 0: return /\S{2,}\s+\S{2,}/.test(form.fullName.trim());
      case 2: return form.profession.trim().length >= 2;
      case 3: return form.city.trim().length >= 2;
      case 4: return digits(form.phone).length === 9 && (form.waSame || digits(form.whatsapp).length === 9);
      case 5: return form.tgMode === "nick" || form.tgSame || !form.tgPhone || digits(form.tgPhone).length === 9;
      case 6: return form.consent;
      case 7: return EMAIL_RE.test(form.email.trim()) && !isUnreliableMail(form.email) && form.password.length >= 8;
      default: return true;
    }
  }, [step, form]);

  const submitInvite = async () => {
    if (inviteId.current) return inviteId.current;
    // The account exists by now, so the photo goes to storage and the request
    // carries only its address.
    const photo = await inviteRepository.uploadPhoto(form.photo);
    const id = await inviteRepository.submit({
      fullName: form.fullName, profession: form.profession, city: form.city, about: form.about,
      phone: "992" + digits(form.phone),
      whatsapp: form.waSame ? "" : "992" + digits(form.whatsapp),
      telegram: hasTelegram ? telegramValue : "",
      instagram: form.instagram.trim().replace(/^@/, ""),
      language: lang, source: (params.get("src") ?? "").slice(0, 40), design: design.key, photo
    });
    inviteId.current = id;
    return id;
  };

  /** Hands the saved request to the account that has just been created. */
  const linkInvite = async () => {
    if (!supabase || !inviteId.current) return;
    await supabase.rpc("link_card_invite", { p_invite: inviteId.current });
  };

  /**
   * The request reaches the moderators only from here. Everything the person
   * typed stays on this page until their address is proven by the code, so a
   * made-up address never becomes a card to review.
   */
  const finish = async () => {
    await submitInvite();
    await linkInvite();
    setPendingEmail("");
    setDone(true);
  };

  const next = async () => {
    if (!canNext) {
      if (step === 0) setError(t.errors.bad_name);
      if (step === 4 || step === 5) setError(t.errors.bad_phone);
      if (step === 6) setError(t.errors.consent_required);
      if (step === 7 && isUnreliableMail(form.email)) setError(unreliableMailNotice[lang]);
      return;
    }
    if (step < total - 1) { setStep(step + 1); return; }
    setBusy(true);
    try {
      if (user) {
        await finish();
        setBusy(false);
        return;
      }
      if (!supabase) throw new Error("unknown");
      const email = form.email.trim().toLowerCase();
      const { data: signUp, error: signUpError } = await supabase.auth.signUp({
        email,
        password: form.password,
        options: { data: { full_name: form.fullName.trim() }, emailRedirectTo: authRedirectUrl("/dashboard") }
      });
      if (signUpError) {
        const text = signUpError.message.toLowerCase();
        throw new Error(text.includes("already") || text.includes("registered") ? "email_taken" : "unknown");
      }
      if (!signUp.session) {
        // Nothing is saved yet — the next thing that happens is the code.
        setPendingEmail(email);
        setCode("");
        setResendLeft(60);
        setBusy(false);
        return;
      }
      await refreshSession();
      await finish();
      return;
    } catch (e) {
      const code = (e as Error).message as keyof typeof t.errors;
      setError(t.errors[code] ?? t.errors.unknown);
      setBusy(false);
      return;
    }
  };

  const confirmCode = async () => {
    if (!supabase || code.length !== 6 || busy) return;
    setBusy(true); setError("");
    try {
      const { data, error: otpError } = await supabase.auth.verifyOtp({ email: pendingEmail, token: code, type: "signup" });
      if (otpError || !data.session) throw new Error("bad_code");
      await refreshSession();
      await finish();
    } catch (e) {
      const key = (e as Error).message as keyof typeof t.errors;
      setError(t.errors[key] ?? t.errors.bad_code);
    } finally { setBusy(false); }
  };

  const resendCode = async () => {
    if (!supabase || resendLeft || busy) return;
    setBusy(true); setError("");
    const { error: resendError } = await supabase.auth.resend({ type: "signup", email: pendingEmail, options: { emailRedirectTo: authRedirectUrl("/dashboard") } });
    setBusy(false);
    if (resendError) setError(t.errors.unknown);
    else setResendLeft(60);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !(e.target instanceof HTMLTextAreaElement) && step >= 0 && !done) { e.preventDefault(); void next(); }
  };

  useEffect(() => {
    if (resendLeft < 1) return;
    const timer = window.setTimeout(() => setResendLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendLeft]);

  const progress = done ? 100 : step < 0 ? 0 : Math.round(((step + 1) / total) * 100);
  const pageStyle = { "--c1": design.c1, "--c2": design.c2, "--acc": design.accent } as CSSProperties;

  return (
    <main className="free-page" style={pageStyle} onKeyDown={onKey}>
      <div className="free-bg" aria-hidden>
        <i /><i />
      </div>

      <header className="free-top">
        <BrandLogo light />
        <div className="free-lang" role="group" aria-label="Language">
          {(["tj", "ru", "en"] as Lang[]).map((l) => (
            <button key={l} type="button" className={l === lang ? "on" : ""} onClick={() => setLang(l)} aria-label={l} title={l === "tj" ? "Тоҷикӣ" : l === "ru" ? "Русский" : "English"}><Flag code={l} /></button>
          ))}
        </div>
      </header>

      <div className="free-progress" aria-hidden><span style={{ width: `${progress}%` }} /></div>

      <section className={`free-wrap ${typing ? "typing" : ""}`}>
        <div className="free-card-zone">
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPhoto} />
          <article className={`free-window ${done ? "done" : ""} ${typing ? "typing" : ""} ${step < 0 ? "intro" : ""}`}>
            <div className="free-window-head">
              <span><small>{t.kicker}</small><strong>{form.fullName.trim() || "Vizora.tj"}</strong></span>
              <span className="free-window-flags"><Flag code="tj" /><Flag code="ru" /><Flag code="en" /></span>
            </div>
            <div className={`free-cover ${swiped ? "" : "hint"}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
              <div key={design.key} className="free-cover-img" style={{ transform: `translateX(${drag * 0.5}px) scale(1.06)` }}><FreeCover design={design.key} /></div>
              {!done && (<>
                <div className="free-bars">{freeCardDesigns.map((d, i) => <i key={d.key} className={i === designIdx ? "on" : ""} />)}</div>
                {!swiped && <div className="free-swipe-hint" aria-hidden><span>👆</span></div>}
                <button type="button" className="free-cover-nav l" onClick={() => go(-1)} aria-label="prev"><ChevronLeft size={18} /></button>
                <button type="button" className="free-cover-nav r" onClick={() => go(1)} aria-label="next"><ChevronRight size={18} /></button>
              </>)}
              <button type="button" className="free-photo" onClick={pickPhoto} aria-label={t.photo}>
                {form.photo ? <img src={form.photo} alt="" /> : <span>{initials(form.fullName)}</span>}
                <i><Camera size={14} /></i>
              </button>
            </div>
            <div className="free-window-body">
              <h3>{form.fullName.trim() || t.previewName}</h3>
              <p>{form.profession.trim() || t.previewRole}</p>
              {form.city && <small><MapPin size={13} /> {form.city}</small>}
              <div className="free-socials">
                <em className={hasTelegram ? "on" : ""}><TelegramIcon size={22} /></em>
                <em className={digits(form.phone).length ? "on wa" : "wa"}><WhatsAppIcon size={22} /></em>
                <em className={form.instagram ? "on" : ""}><InstagramIcon size={22} /></em>
              </div>
              <div className="free-acts">
                <span className={digits(form.phone).length ? "on" : ""}><Phone size={16} />{t.call}</span>
                <span className={form.city ? "on" : ""}><MapPin size={16} />{form.city || "—"}</span>
              </div>
              <div className="free-save"><UserPlus size={17} /> {t.save}</div>
            </div>
          </article>
        </div>

        {pendingEmail && !done ? (
          <div className="free-panel free-code">
            <h1>{t.codeTitle}</h1>
            <p className="free-hint">{t.codeText} <strong>{pendingEmail}</strong></p>
            <input className="free-input free-code-input" value={code} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" autoFocus onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
            {error && <div className="free-error">{error}</div>}
            <div className="free-actions">
              <button type="button" className="free-ghost" onClick={() => { setPendingEmail(""); setError(""); setStep(total - 1); }}>{t.codeChange}</button>
              <button type="button" className={`free-btn ${code.length === 6 ? "" : "dim"}`} disabled={busy || code.length !== 6} onClick={() => void confirmCode()}>{busy ? t.sending : t.codeConfirm} <ArrowRight size={18} /></button>
            </div>
            <button type="button" className="free-resend" disabled={busy || resendLeft > 0} onClick={() => void resendCode()}>{resendLeft ? `${t.codeResend} (${resendLeft})` : t.codeResend}</button>
          </div>
        ) : done ? (
          <div className="free-panel free-done">
            <div className="free-burst" aria-hidden>{Array.from({ length: 18 }).map((_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div>
            <h1>{t.doneTitle}</h1>
            <p>{t.doneText}</p>
            <p className="free-done-note">{t.doneAccount}</p>
            <p className="free-done-more">{t.doneMore}</p>
            <div className="free-cta-grid">
              <a className="free-cta wa" href={`/invite?lang=${lang}`}>
                <span className="ico"><WhatsAppIcon size={26} /></span><span><b>{t.share}</b><small>{t.shareSub}</small></span><span className="badge">👥 3</span>
              </a>
              <a className="free-cta ig" href="https://www.instagram.com/vizora.tj/" target="_blank" rel="noreferrer">
                <span className="ico"><InstagramIcon size={26} /></span><span><b>{t.follow}</b><small>{t.followSub}</small></span><span className="badge">@vizora.tj</span>
              </a>
            </div>
          </div>
        ) : step < 0 ? (
          <div className="free-panel free-intro">
            <span className="free-badge"><Sparkles size={15} /> {promoOn ? t.badge : t.badgeAfter}</span>
            <h1>{promoOn ? t.heroTitle : t.heroTitleAfter}</h1>
            <p>{t.heroText}</p>
            {promoOn && <div className="free-gift">{t.gift}</div>}
            <button type="button" className="free-btn" onClick={() => setStep(0)}>{t.start} <ArrowRight size={18} /></button>
          </div>
        ) : (
          <div className="free-panel" key={step} ref={panelRef} onFocus={(e) => { if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) setTyping(true); }} onBlur={() => setTyping(false)}>
            <div className="free-count">{step + 1} / {total}</div>
            <h1>{t.steps[step].q}</h1>
            <p className="free-hint">{t.steps[step].hint}</p>

            {step === 0 && <input ref={(el) => { inputRef.current = el; }} className="free-input" value={form.fullName} placeholder={t.steps[0].ph} autoComplete="name" maxLength={60} onChange={(e) => set("fullName", e.target.value)} />}

            {step === 1 && (
              <div className="free-photo-step">
                <button type="button" className="free-photo-big" onClick={pickPhoto}>
                  {form.photo ? <img src={form.photo} alt="" /> : <span>{initials(form.fullName)}</span>}
                  <i><Camera size={20} /></i>
                </button>
                <button type="button" className="free-btn free-btn-soft" onClick={pickPhoto}><Camera size={18} /> {form.photo ? t.photoChange : t.photo}</button>
                {form.photo && <button type="button" className="free-ghost" onClick={() => set("photo", "")}>✕ {t.photoRemove}</button>}
              </div>
            )}

            {step === 2 && (<>
              <div className="free-chips">{t.professions.map((p) => <button type="button" key={p} className={form.profession === p ? "on" : ""} onClick={() => set("profession", p)}>{p}</button>)}</div>
              <input ref={(el) => { inputRef.current = el; }} className="free-input" value={(t.professions as readonly string[]).includes(form.profession) ? "" : form.profession} placeholder={t.steps[2].ph} maxLength={60} onChange={(e) => set("profession", e.target.value)} />
            </>)}

            {step === 3 && (<>
              <div className="free-chips">{t.cities.map((c) => <button type="button" key={c} className={form.city === c ? "on" : ""} onClick={() => set("city", c)}>{c}</button>)}</div>
              <input ref={(el) => { inputRef.current = el; }} className="free-input" value={(t.cities as readonly string[]).includes(form.city) ? "" : form.city} placeholder={t.steps[3].ph} maxLength={40} onChange={(e) => set("city", e.target.value)} />
            </>)}

            {step === 4 && (<>
              <label className="free-phone"><Phone size={18} /><span>+992</span><input ref={(el) => { inputRef.current = el; }} inputMode="tel" value={fmtPhone(form.phone)} placeholder={t.steps[4].ph} onChange={(e) => set("phone", e.target.value)} /></label>
              <button type="button" className={`free-toggle ${form.waSame ? "on" : ""}`} onClick={() => set("waSame", !form.waSame)}><i>{form.waSame && <Check size={14} />}</i>{t.waSame}</button>
              {!form.waSame && <label className="free-phone"><WhatsAppIcon size={18} /><span>+992</span><input inputMode="tel" value={fmtPhone(form.whatsapp)} placeholder={t.waOther} onChange={(e) => set("whatsapp", e.target.value)} /></label>}
            </>)}

            {step === 5 && (<>
              <div className="free-social-head"><TelegramIcon size={22} /><b>Telegram</b>
                <div className="free-seg">
                  <button type="button" className={form.tgMode === "nick" ? "on" : ""} onClick={() => set("tgMode", "nick")}>{t.tgNick}</button>
                  <button type="button" className={form.tgMode === "phone" ? "on" : ""} onClick={() => set("tgMode", "phone")}>{t.tgPhone}</button>
                </div>
              </div>
              {form.tgMode === "nick" ? (
                <label className="free-phone"><span>@</span><input ref={(el) => { inputRef.current = el; }} value={form.telegram.replace(/^@/, "")} placeholder="username" maxLength={40} onChange={(e) => set("telegram", e.target.value.replace(/\s/g, ""))} /></label>
              ) : (<>
                <button type="button" className={`free-toggle ${form.tgSame ? "on" : ""}`} onClick={() => set("tgSame", !form.tgSame)}><i>{form.tgSame && <Check size={14} />}</i>{t.tgSame}{digits(form.phone).length === 9 ? ` (+992 ${fmtPhone(form.phone)})` : ""}</button>
                {!form.tgSame && <label className="free-phone"><span>+992</span><input inputMode="tel" value={fmtPhone(form.tgPhone)} placeholder="90 000 00 00" onChange={(e) => set("tgPhone", e.target.value)} /></label>}
              </>)}
              <div className="free-social-head free-social-gap"><InstagramIcon size={22} /><b>Instagram</b></div>
              <label className="free-phone"><span>@</span><input value={form.instagram.replace(/^@/, "")} placeholder="username" maxLength={40} onChange={(e) => set("instagram", e.target.value.replace(/\s/g, ""))} /></label>
            </>)}

            {step === 6 && (<>
              <textarea ref={(el) => { inputRef.current = el; }} className="free-input free-area" value={form.about} placeholder={t.steps[6].ph} maxLength={150} onChange={(e) => set("about", e.target.value)} />
              <div className="free-left">{150 - form.about.length}</div>
              <button type="button" className={`free-toggle ${form.consent ? "on" : ""}`} onClick={() => set("consent", !form.consent)}><i>{form.consent && <Check size={14} />}</i>{t.consent}</button>
            </>)}

            {step === 7 && (
              <div className="free-account">
                <input ref={(el) => { inputRef.current = el; }} className="free-input" type="email" inputMode="email" autoComplete="email" value={form.email} placeholder={t.steps[7].ph} maxLength={120} onChange={(e) => set("email", e.target.value)} />
                <div className="free-pass">
                  <input className="free-input" type={showPassword ? "text" : "password"} autoComplete="new-password" value={form.password} placeholder={t.passwordPh} maxLength={72} onChange={(e) => set("password", e.target.value)} />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={t.passwordPh}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </div>
                <p className="free-note"><UserPlus size={14} /> {t.accountNote}</p>
                <p className="free-note">{t.haveAccount} <a href="/login">{t.enter}</a></p>
                <SocialAuthButtons
                  language={lang}
                  only={["telegram"]}
                  onError={setError}
                  onSignedIn={() => { setBusy(true); void finish().finally(() => setBusy(false)); }}
                />
              </div>
            )}

            {error && <div className="free-error">{error}</div>}

            <div className="free-actions">
              <button type="button" className="free-ghost" onClick={() => setStep(step - 1)}><ArrowLeft size={18} /> {t.back}</button>
              {(step === 5 && !hasTelegram && !form.instagram) || (step === 1 && !form.photo) ? (
                <button type="button" className="free-btn" onClick={() => setStep(step + 1)}>{t.skip} <ArrowRight size={18} /></button>
              ) : (
                <button type="button" className={`free-btn ${canNext ? "" : "dim"}`} disabled={busy} onClick={() => void next()}>
                  {step === total - 1 ? (busy ? t.sending : t.send) : t.next} <ArrowRight size={18} />
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
