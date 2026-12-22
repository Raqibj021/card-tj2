import { ArrowLeft, ArrowRight, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, Minus, Plus, Copy, Eye, EyeOff, Gift, MapPin, Phone, Share2, Upload, UserPlus } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ChangeEvent, type FormEvent, type KeyboardEvent, type PointerEvent } from "react";
import { Link, useSearchParams, useNavigate } from "react-router";
import { TelegramPhone } from "./TelegramMini";
import BrandLogo from "../components/BrandLogo";
import WhatsAppIcon from "../components/icons/WhatsAppIcon";
import { useApp } from "../context/AppContext";
import { tiktokHandle } from "../../public/phone-contact/tiktok.js";
import FreeCover, { coverPhotos } from "../components/FreeCover";
import StartTrust from "../components/StartTrust";
import { freeCardDesigns } from "../lib/freeCardDesigns";
import SocialAuthButtons from "../components/SocialAuthButtons";
import TikTokIcon from "../components/TikTokIcon";
import { useAuth } from "../context/AuthContext";
import { isUnreliableMail, unreliableMailNotice } from "../lib/mailDomains";
import { inviteRepository } from "../lib/inviteRepository";
import { authRedirectUrl } from "../lib/siteUrl";
import { supabase } from "../lib/supabase";
import { createSlug } from "../lib/cardUtils";
import { nfcCardDesigns } from "../lib/nfcCardCatalog";
import { NewYearHero, NewYearSnow } from "../components/NewYearDecor";
import { START_PRICES, NEW_YEAR_PROMO_PRICE, newYearPromoActive, nfcUnitPrice, WALLETS, guessCategorySlug, startRepository, type StartCard, type StartCategory, type StartOrder, type StartPlan, type StartState } from "../lib/startRepository";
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
    heroTitle: "Визиткаи рақамӣ", heroTime: "дар 1 дақиқа",
    heroText: "Муқоваро интихоб кунед ва маълумоти тамосро илова намоед. Визиткаро бо пайванд, рамзи QR ё корти NFC мубодила кунед.",
    cover: "Муқова", previousCover: "Муқоваи пешина", nextCover: "Муқоваи навбатӣ",
    promoAction: "Бо тахфиф сохтан", promoUntil: "то 31 декабр", login: "Воридшавӣ",
    tiktokHint: "Номи корбар ё пайванд ба профили TikTok-ро ворид кунед.",
    start: "Оғоз кардан", next: "Давом", back: "Бозгашт", skip: "Гузарондан", send: "Сохтани визитка", sending: "Фиристода мешавад…",
    photo: "Акс илова кунед", photoChange: "Акси дигар", photoRemove: "Нест кардан", save: "Нигоҳ доштани тамос", call: "Занг", shareCard: "Мубодила", kicker: "ВИЗИТКАИ ЭЛЕКТРОНӢ", 
    steps: [
      { q: "Шиносоӣ кунем! Номи шумо чист?", hint: "Ном ва насаб, тавре ки дар визитка бошад", ph: "Масалан: Фарҳод Каримов" },
      { q: "Акси худро илова кунед 📷", hint: "Визитка бо акс бештар бовар ба вуҷуд меорад. Ихтиёрӣ", ph: "" },
      { q: "Шумо чӣ кор мекунед?", hint: "Касбро интихоб кунед ё нависед", ph: "Касби худро нависед" },
      { q: "Дар кадом шаҳр кор мекунед?", hint: "Шаҳр дар визиткаи шумо нишон дода мешавад", ph: "Шаҳри дигар" },
      { q: "Рақами телефон", hint: "Мизоҷон бо як ламс ба шумо занг мезананд", ph: "90 000 00 00" },
      { q: "Шабакаҳои иҷтимоӣ", hint: "Ихтиёрӣ — метавонед гузаронед", ph: "" },
      { q: "Дар бораи худ", hint: "Як-ду ҷумла дар бораи кор ва хизматҳоятон (ихтиёрӣ)", ph: "Масалан: Таъмири хона ва офис, 8 сол таҷриба" },
      { q: "Ҳисоби шахсии худро созед 🔐", hint: "Бо Google ё Telegram ворид шавед ё почта ва ниҳонвожаро нависед.", ph: "name@example.com" }
    ],
    professions: ["Сартарош", "Ронанда", "Устои таъмир", "Духтур", "Муаллим", "Ҳуқуқшинос", "Дизайнер", "Фурӯшанда", "Барномасоз", "Тарҷумон", "Ошпаз", "Мушовир"],
    cities: ["Душанбе", "Хуҷанд", "Бохтар", "Кӯлоб", "Истаравшан", "Панҷакент", "Хоруғ", "Турсунзода", "Ваҳдат", "Ҳисор"],
    waSame: "WhatsApp ҳам дар ҳамин рақам", waOther: "Рақами WhatsApp",
    tgNick: "@ник", tgPhone: "Рақам", tgSame: "Telegram дар ҳамин рақам",
    consent: "Розӣ ҳастам, ки визиткаи ман дар сайти vizora.tj ҷойгир карда шавад",
    previewName: "Номи шумо", previewRole: "Касби шумо",
    readyBadge: "Визитка тайёр аст", readyTitle: "Визиткаи шумо тайёр\u00a0аст\u00a0🎉", readyText: "Танҳо фаъол кардан монд. Тарофаро интихоб кунед — пас аз санҷиш визитка барои ҳама кушода мешавад.",
    planPersonal: "Шахсӣ", planPersonalText: "Визитка танҳо барои шумо: пайванд, QR-код ва NFC. Онро худатон ба мизоҷон ва шарикон мефиристед.",
    planPro: "PRO", planProText: "Ҳама чиз аз Мутахассис + портфолио ё маҳсулот, ки дар кабинет илова мекунед (то 20 акс).",
    planSpecialist: "Мутахассис", planSpecialistText:"Ҳама чиз аз тарофаи Шахсӣ + шумо дар каталоги мутахассисони vizora.tj. Мизоҷон шуморо худашон меёбанд ва тамосҳои шумо ба онҳо дастрас мешаванд.",
    best: "Фоиданоктар", perYear: "сомонӣ / сол", perMonth: "≈ {x} сомонӣ дар як моҳ", currency: "сомонӣ", category: "Категория дар каталог", categoryPick: "Категорияро интихоб кунед", licenseNote: "Барои духтурон ва ҳуқуқшиносон маъмур метавонад ҳуҷҷат талаб кунад.",
    companyTitle: "Барои ширкат", companyText: "Визиткаҳо барои ҳамаи кормандон бо як тарҳ — нархи махсус", nfcTitle: "Кортҳои NFC-и Vizora", nfcText: "Тарҳ ва шумораро интихоб кунед — мо чоп карда месупорем.", nfcTiers: ["1–2 адад · 45 с.", "3–4 адад · 40 с.", "5+ адад · 38 с."], nfcEach: "барои як корт", nfcPick: "Тарҳи кортро интихоб кунед", nfcChosen: "Интихоб шуд: {n} адад — {s} сомонӣ", nfcAdd: "Илова", nfcPcs: "адад", total: "Ҳамагӣ", toPay: "Ба пардохт", editCard: "Тағйир",
    payTitle: "Пардохт", payText: "Маблағро ба яке аз ҳамёнҳо гузаронед ва расидро бор кунед. Мо дар давоми 3 соат месанҷем.", amount: "Маблағи пардохт", copy: "Нусха", copied: "Рақам нусхабардорӣ шуд — онро дар барнома гузоред ва маблағро нависед.",
    openDc: "Кушодани DC Next", openAlif: "Кушодани Alif", walletDc: "DC Next — ҳамён", walletAlif: "Alif — рақам", desktopHint: "Аз телефон гузаронед: барномаро кушоед, рақамро гузоред ва маблағро нависед.",
    customer: "Ному насаб", phoneLabel: "Телефон", payer: "Номи фиристандаи пул", payerHint: "Чӣ тавре ки дар расид навишта шудааст", receipt: "Бор кардани расид", receiptHint: "Скриншот ё PDF, то 5 МБ", submitPay: "Фиристодани расид",
    sentTitle: "Дархост фиристода шуд ✅", sentText: "Мо расид ва визиткаро дар давоми 3 соат месанҷем. Пас аз тасдиқ визитка фаъол мешавад ва ба почтаи шумо мактуб меояд.", orderNo: "Рақами дархост", openCabinet: "Кушодани утоқи шахсӣ",
    inviteTitle: "Дӯстро даъват кунед — +2\u00a0моҳ", inviteText: "Агар дӯстатон бо пайванди шумо визитка пардохт кунад, ба тарофаи шумо 2 моҳ илова мешавад.", inviteBtn: "Даъват кардан",
    existsTitle: "Шумо аллакай визитка доред", existsText: "Визиткаи шумо дар утоқи шахсӣ аст. Дар он ҷо метавонед онро тағйир диҳед ва ба мизоҷон фиристед.", openCard: "Кушодани визитка", rejected: "Пардохти қаблӣ қабул нашуд", nfcShort: "корти NFC",
    passwordPh: "Рамз — на камтар аз 8 аломат", accountNote: "Утоқи шахсӣ ва визитка якҷоя сохта мешаванд.", haveAccount: "Аллакай ҳисоб доред?", enter: "Ворид шавед", codeTitle: "Почтаро тасдиқ кунед", codeText: "Рамзи шашрақамаро фиристодем ба", codeConfirm: "Тасдиқ", codeResend: "Рамзро дубора фиристед", codeChange: "Почтаи дигар", doneAccount: "Утоқи шахсии шумо омода аст — визитка пас аз тасдиқ дар ҳамон ҷо пайдо мешавад.",
    errors: { category_required: "Категорияро дар каталог интихоб кунед", nfc_empty: "Ақаллан як кортро интихоб кунед ё аломатро бардоред.", receipt_type: "Танҳо JPG, PNG ё PDF", receipt_size: "Расид бояд то 5 МБ бошад", bad_customer: "Ном, телефон ва номи фиристандаро дуруст нависед", no_card: "Аввал визиткаро созед", bad_profession: "Касбро дурусттар нависед", unavailable: "Сервер муваққатан дастнорас аст. Каме дертар кӯшиш кунед", auth_required: "Аввал ворид шавед", bad_email: "Почтаи электронии дурустро нависед", bad_password: "Рамз бояд на камтар аз 8 аломат бошад", email_taken: "Ин почта аллакай сабт шудааст — ворид шавед", bad_code: "Рамз нодуруст аст ё муҳлаташ гузашт", bad_name: "Лутфан ном ва насабро пурра нависед", bad_phone: "Рақам бояд 9 рақам бошад: 90 000 00 00", bad_whatsapp: "Рақами WhatsApp нодуруст аст", too_many_requests: "Аз ин рақам аллакай дархост фиристода шудааст", consent_required: "Лутфан розигиро қайд кунед", unknown: "Хатогӣ рӯй дод. Боз кӯшиш кунед ё ба WhatsApp нависед" }
  },
  ru: {
    heroTitle: "Цифровая визитка", heroTime: "за 1 минуту",
    heroText: "Выберите обложку и добавьте контакты. Делитесь визиткой по ссылке, через QR-код или NFC-карту.",
    cover: "Обложка", previousCover: "Предыдущая обложка", nextCover: "Следующая обложка",
    promoAction: "Создать по акции", promoUntil: "до 31 декабря", login: "Войти",
    tiktokHint: "Введите имя пользователя или ссылку на профиль TikTok.",
    start: "Начать", next: "Дальше", back: "Назад", skip: "Пропустить", send: "Создать визитку", sending: "Отправляем…",
    photo: "Добавить фото", photoChange: "Сменить фото", photoRemove: "Убрать", save: "Сохранить контакт", call: "Позвонить", shareCard: "Поделиться", kicker: "ЦИФРОВАЯ ВИЗИТКА", 
    steps: [
      { q: "Давайте знакомиться! Как вас зовут?", hint: "Имя и фамилия, как на визитке", ph: "Например: Фарход Каримов" },
      { q: "Добавьте своё фото 📷", hint: "Визитке с фото доверяют больше. Необязательно", ph: "" },
      { q: "Чем вы занимаетесь?", hint: "Выберите профессию или напишите свою", ph: "Напишите профессию" },
      { q: "В каком городе работаете?", hint: "Город будет указан на визитке", ph: "Другой город" },
      { q: "Номер телефона", hint: "Клиенты позвонят вам в одно касание", ph: "90 000 00 00" },
      { q: "Соцсети", hint: "Необязательно — можно пропустить", ph: "" },
      { q: "О себе", hint: "Пара слов о работе и услугах (необязательно)", ph: "Например: Ремонт квартир и офисов, опыт 8 лет" },
      { q: "Создайте личный кабинет 🔐", hint: "Войдите через Google или Telegram либо укажите почту и пароль.", ph: "name@example.com" }
    ],
    professions: ["Парикмахер", "Водитель", "Мастер ремонта", "Врач", "Учитель", "Юрист", "Дизайнер", "Продавец", "Программист", "Переводчик", "Повар", "Консультант"],
    cities: ["Душанбе", "Худжанд", "Бохтар", "Куляб", "Истаравшан", "Пенджикент", "Хорог", "Турсунзаде", "Вахдат", "Гиссар"],
    waSame: "WhatsApp на этом же номере", waOther: "Номер WhatsApp",
    tgNick: "@ник", tgPhone: "Номер", tgSame: "Telegram на этом же номере",
    consent: "Согласен(на) на размещение моей визитки на сайте vizora.tj",
    previewName: "Ваше имя", previewRole: "Ваша профессия",
    readyBadge: "Визитка готова", readyTitle: "Ваша визитка готова\u00a0🎉", readyText: "Осталось активировать. Выберите тариф — после проверки визитка откроется для всех.",
    planPersonal: "Личная", planPersonalText: "Визитка только для вас: ссылка, QR-код и NFC. Вы сами отправляете её клиентам и партнёрам.",
    planPro: "PRO", planProText: "Всё из «Специалист» + портфолио или товары, которые добавите в кабинете (до 20 фото).",
    planSpecialist: "Специалист", planSpecialistText:"Всё из тарифа «Личная» + вы в каталоге специалистов vizora.tj. Клиенты сами находят вас, и ваши контакты им доступны.",
    best: "Выгоднее", perYear: "сомони / год", perMonth: "≈ {x} сомони в месяц", currency: "сомони", category: "Категория в каталоге", categoryPick: "Выберите категорию", licenseNote: "Для врачей и юристов администратор может запросить документ.",
    companyTitle: "Для компании", companyText: "Визитки всем сотрудникам в едином стиле — особая цена", nfcTitle: "NFC-карты Vizora", nfcText: "Выберите дизайн и количество — мы напечатаем и передадим.", nfcTiers: ["1–2 шт · 45 с.", "3–4 шт · 40 с.", "5+ шт · 38 с."], nfcEach: "за карту", nfcPick: "Выберите дизайн карты", nfcChosen: "Выбрано: {n} шт. — {s} сомони", nfcAdd: "Добавить", nfcPcs: "шт.", total: "Итого", toPay: "К оплате", editCard: "Изменить",
    payTitle: "Оплата", payText: "Переведите сумму на один из кошельков и загрузите чек. Проверим в течение 3 часов.", amount: "Сумма к оплате", copy: "Копировать", copied: "Номер скопирован — вставьте его в приложении и укажите сумму.",
    openDc: "Открыть DC Next", openAlif: "Открыть Alif", walletDc: "DC Next — кошелёк", walletAlif: "Alif — номер", desktopHint: "Переведите с телефона: откройте приложение, вставьте номер и укажите сумму.",
    customer: "Имя и фамилия", phoneLabel: "Телефон", payer: "Имя отправителя платежа", payerHint: "Как указано в чеке", receipt: "Загрузить чек", receiptHint: "Скриншот или PDF, до 5 МБ", submitPay: "Отправить чек",
    sentTitle: "Заявка отправлена ✅", sentText: "Проверим чек и визитку в течение 3 часов. После одобрения визитка заработает, а на почту придёт письмо.", orderNo: "Номер заявки", openCabinet: "Открыть личный кабинет",
    inviteTitle: "Пригласите друга — +2\u00a0месяца", inviteText: "Если друг оплатит визитку по вашей ссылке, к вашему тарифу добавится 2 месяца.", inviteBtn: "Пригласить",
    existsTitle: "У вас уже есть визитка", existsText: "Ваша визитка — в личном кабинете. Там её можно изменить и отправить клиентам.", openCard: "Открыть визитку", rejected: "Прошлая оплата не принята", nfcShort: "NFC-карта",
    passwordPh: "Пароль — минимум 8 символов", accountNote: "Кабинет и визитка создаются одновременно.", haveAccount: "Уже есть аккаунт?", enter: "Войдите", codeTitle: "Подтвердите почту", codeText: "Шестизначный код отправлен на", codeConfirm: "Подтвердить", codeResend: "Отправить код ещё раз", codeChange: "Другая почта", doneAccount: "Личный кабинет уже готов — визитка появится в нём сразу после проверки.",
    errors: { category_required: "Выберите категорию в каталоге", nfc_empty: "Выберите хотя бы одну карту или снимите галочку.", receipt_type: "Только JPG, PNG или PDF", receipt_size: "Чек — до 5 МБ", bad_customer: "Проверьте имя, телефон и имя отправителя", no_card: "Сначала создайте визитку", bad_profession: "Укажите профессию понятнее", unavailable: "Сервер временно недоступен. Попробуйте чуть позже", auth_required: "Сначала войдите", bad_email: "Введите настоящую электронную почту", bad_password: "Пароль — минимум 8 символов", email_taken: "Эта почта уже зарегистрирована — войдите в кабинет", bad_code: "Код неверный или истёк", bad_name: "Пожалуйста, укажите имя и фамилию полностью", bad_phone: "Номер должен быть из 9 цифр: 90 000 00 00", bad_whatsapp: "Номер WhatsApp указан неверно", too_many_requests: "С этого номера заявка уже отправлена", consent_required: "Пожалуйста, отметьте согласие", unknown: "Что-то пошло не так. Попробуйте ещё раз или напишите в WhatsApp" }
  },
  en: {
    heroTitle: "Digital business card", heroTime: "in 1 minute",
    heroText: "Pick a cover and add your details. Share your card with a link, QR code or NFC card.",
    cover: "Cover", previousCover: "Previous cover", nextCover: "Next cover",
    promoAction: "Get the offer", promoUntil: "until December 31", login: "Sign in",
    tiktokHint: "Enter a username or a link to a TikTok profile.",
    start: "Get started", next: "Next", back: "Back", skip: "Skip", send: "Create my card", sending: "Sending…",
    photo: "Add photo", photoChange: "Change photo", photoRemove: "Remove", save: "Save contact", call: "Call", shareCard: "Share", kicker: "DIGITAL CARD", 
    steps: [
      { q: "Nice to meet you! What's your name?", hint: "First and last name, as on the card", ph: "e.g. Farhod Karimov" },
      { q: "Add your photo 📷", hint: "People trust cards with a photo more. Optional", ph: "" },
      { q: "What do you do?", hint: "Pick a profession or type your own", ph: "Type your profession" },
      { q: "Which city do you work in?", hint: "The city appears on your card", ph: "Other city" },
      { q: "Phone number", hint: "Clients call you with one tap", ph: "90 000 00 00" },
      { q: "Social media", hint: "Optional — you can skip", ph: "" },
      { q: "About you", hint: "A sentence about your work and services (optional)", ph: "e.g. Home and office repairs, 8 years of experience" },
      { q: "Create your account 🔐", hint: "Use Google, Telegram or your email and password.", ph: "name@example.com" }
    ],
    professions: ["Barber", "Driver", "Repair master", "Doctor", "Teacher", "Lawyer", "Designer", "Sales", "Developer", "Translator", "Chef", "Consultant"],
    cities: ["Dushanbe", "Khujand", "Bokhtar", "Kulob", "Istaravshan", "Panjakent", "Khorog", "Tursunzoda", "Vahdat", "Hisor"],
    waSame: "WhatsApp on the same number", waOther: "WhatsApp number",
    tgNick: "@username", tgPhone: "Number", tgSame: "Telegram on the same number",
    consent: "I agree to publish my card on vizora.tj",
    previewName: "Your name", previewRole: "Your profession",
    readyBadge: "Card ready", readyTitle: "Your card is ready\u00a0🎉", readyText: "It only needs activating. Choose a plan — after review the card opens to everyone.",
    planPersonal: "Personal", planPersonalText: "A card just for you: link, QR code and NFC. You send it to clients and partners yourself.",
    planPro: "PRO", planProText: "Everything in Specialist + a portfolio or products you add in your dashboard (up to 20 photos).",
    planSpecialist: "Specialist", planSpecialistText:"Everything in Personal + you are listed in the vizora.tj specialists directory. Clients find you on their own and can see your contacts.",
    best: "Best value", perYear: "somoni / year", perMonth: "≈ {x} somoni a month", currency: "somoni", category: "Directory category", categoryPick: "Choose a category", licenseNote: "For doctors and lawyers the administrator may ask for a document.",
    companyTitle: "For a company", companyText: "Cards for every employee in one style — special price", nfcTitle: "Vizora NFC cards", nfcText: "Pick designs and quantities — we print them and hand them over.", nfcTiers: ["1–2 pcs · 45 s.", "3–4 pcs · 40 s.", "5+ pcs · 38 s."], nfcEach: "per card", nfcPick: "Pick a card design", nfcChosen: "Selected: {n} pcs — {s} somoni", nfcAdd: "Add", nfcPcs: "pcs", total: "Total", toPay: "To payment", editCard: "Edit",
    payTitle: "Payment", payText: "Send the amount to one of the wallets and upload the receipt. We review it within 3 hours.", amount: "Amount due", copy: "Copy", copied: "Number copied — paste it in the app and enter the amount.",
    openDc: "Open DC Next", openAlif: "Open Alif", walletDc: "DC Next — wallet", walletAlif: "Alif — number", desktopHint: "Pay from your phone: open the app, paste the number and enter the amount.",
    customer: "Full name", phoneLabel: "Phone", payer: "Payment sender’s name", payerHint: "As shown on the receipt", receipt: "Upload receipt", receiptHint: "Screenshot or PDF, up to 5 MB", submitPay: "Send receipt",
    sentTitle: "Request sent ✅", sentText: "We review the receipt and the card within 3 hours. Once approved, the card goes live and you get an email.", orderNo: "Request number", openCabinet: "Open my account",
    inviteTitle: "Invite a friend — +2\u00a0months", inviteText: "If a friend pays for a card through your link, 2 months are added to your plan.", inviteBtn: "Invite",
    existsTitle: "You already have a card", existsText: "Your card is in your account. You can edit it there and send it to clients.", openCard: "Open card", rejected: "Your previous payment was not accepted", nfcShort: "NFC card",
    passwordPh: "Password — at least 8 characters", accountNote: "The cabinet and the card are created together.", haveAccount: "Already have an account?", enter: "Sign in", codeTitle: "Confirm your email", codeText: "A six-digit code went to", codeConfirm: "Confirm", codeResend: "Send the code again", codeChange: "Use another email", doneAccount: "Your cabinet is ready — the card appears there as soon as it is approved.",
    errors: { category_required: "Choose a directory category", nfc_empty: "Pick at least one card or untick the box.", receipt_type: "Only JPG, PNG or PDF", receipt_size: "The receipt must be under 5 MB", bad_customer: "Check the name, phone and sender name", no_card: "Create your card first", bad_profession: "Describe your profession more clearly", unavailable: "The server is unavailable. Try again shortly", auth_required: "Please sign in first", bad_email: "Enter a real email address", bad_password: "The password needs at least 8 characters", email_taken: "That email is already registered — sign in instead", bad_code: "The code is wrong or has expired", bad_name: "Please enter your full first and last name", bad_phone: "The number must have 9 digits: 90 000 00 00", bad_whatsapp: "The WhatsApp number is invalid", too_many_requests: "A request from this number was already sent", consent_required: "Please tick the consent box", unknown: "Something went wrong. Try again or message us on WhatsApp" }
  }
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const digits = (v: string) => v.replace(/\D/g, "").replace(/^992/, "").slice(0, 9);
const fmtPhone = (v: string) => { const d = digits(v); return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" "); };
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "✦";

const DRAFT_KEY = "vizora.start.v1";
const REF_KEY = "vizora.ref";
const isMobile = () => typeof navigator !== "undefined" && /android|iphone|ipad|ipod/i.test(navigator.userAgent);
const isAndroid = () => typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
/** Opens the wallet app: on Android through an intent that falls back to Play, on iPhone through the App Store page. */
const walletLink = (app: "dc" | "alif") => {
  const pkg = app === "dc" ? "tj.dc.next1" : "tj.alif.mobi";
  const ios = app === "dc" ? "https://apps.apple.com/app/id1575124638" : "https://apps.apple.com/app/id1331374853";
  if (isAndroid()) return `intent://#Intent;package=${pkg};S.browser_fallback_url=${encodeURIComponent(`https://play.google.com/store/apps/details?id=${pkg}`)};end`;
  return ios;
};
const fmtWallet = (v: string) => v.replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3");
const monthly = (price: number) => (Math.round((price / 12) * 10) / 10).toString().replace(".", ",");

type Phase = "form" | "plans" | "pay" | "sent" | "exists";
type StartForm = { fullName: string; profession: string; city: string; phone: string; waSame: boolean; whatsapp: string; tgMode: "nick" | "phone"; telegram: string; tgSame: boolean; tgPhone: string; instagram: string; tiktok: string; about: string; consent: boolean; photo: string; email: string; password: string };
const emptyForm: StartForm = { fullName: "", profession: "", city: "", phone: "", waSame: true, whatsapp: "", tgMode: "nick", telegram: "", tgSame: true, tgPhone: "", instagram: "", tiktok: "", about: "", consent: true, photo: "", email: "", password: "" };

/** What the person typed survives a reload and the trip to Google and back. The password never does. */
type Draft = { form: Omit<StartForm, "password">; designIdx: number; step: number; reached: boolean; promo?: boolean };
const readDraft = (miniKey?: string): Draft | null => {
  try {
    const raw = miniKey ? sessionStorage.getItem(miniKey) : localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Draft;
    return parsed && parsed.form ? parsed : null;
  } catch { return null; }
};
const clearDraft = () => { try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ } };

export default function FreeCardPage({ promo: promoPage = false, inTelegram = false }: { promo?: boolean; inTelegram?: boolean }) {
  const navigate = useNavigate();
  const { language: lang, setLanguage: setLang } = useApp();
  const [params] = useSearchParams();
  const t = copy[lang];
  const { user, refreshSession } = useAuth();
  const miniKey = inTelegram && user ? DRAFT_KEY + "." + user.id : undefined;
  const [draft] = useState(() => readDraft(miniKey));
  const [promoFlow, setPromoFlow] = useState(Boolean(draft?.promo));
  const festive = newYearPromoActive();
  const promo = festive && (promoPage || promoFlow);
  const [step, setStep] = useState(() => Math.min(draft?.step ?? -1, 6));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<Phase>("form");
  const done = phase !== "form";
  const [showPassword, setShowPassword] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const intro = !done && step < 0 && !pendingEmail;
  const [code, setCode] = useState("");
  const [resendLeft, setResendLeft] = useState(0);
  const [designIdx, setDesignIdx] = useState(() => {
    const index = draft?.designIdx ?? 0;
    return freeCardDesigns[index] ? index : 0;
  });
  const [form, setForm] = useState<StartForm>(() => ({
    ...emptyForm, ...(draft?.form ?? {}), password: "",
    ...(inTelegram && !draft ? { fullName: String(user?.user_metadata?.full_name ?? "").slice(0, 60) } : {})
  }));
  const [reached, setReached] = useState(() => Boolean(draft?.reached));
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const swipe = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const finishing = useRef(false);

  // plans and payment
  const [plan, setPlan] = useState<StartPlan>("personal");
  const [nfc, setNfc] = useState(false);
  /** NFC basket: design id → quantity (1..20) */
  const [basket, setBasket] = useState<Record<string, number>>({});
  const [categories, setCategories] = useState<StartCategory[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [order, setOrder] = useState<StartOrder | null>(null);
  const [rejection, setRejection] = useState("");
  const [cardSlug, setCardSlug] = useState("");
  const [payer, setPayer] = useState({ customerName: "", phone: "", payerName: "" });
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [copiedNote, setCopiedNote] = useState(false);

  // Someone who is already signed in does not need the account step.
  const total = t.steps.length - (user ? 1 : 0);
  const design = freeCardDesigns[designIdx];
  const price = promo ? NEW_YEAR_PROMO_PRICE : START_PRICES[plan];
  const nfcQty = Object.values(basket).reduce((sum, n) => sum + n, 0);
  const nfcUnit = nfcUnitPrice(nfcQty);
  const nfcSum = nfc ? nfcQty * nfcUnit : 0;
  const nfcSaved = nfcQty * START_PRICES.nfc - nfcQty * nfcUnit;
  const due = price + nfcSum;
  const setQty = (id: string, n: number) => setBasket((b) => {
    const next = { ...b };
    const q = Math.max(0, Math.min(20, n));
    if (q) next[id] = q; else delete next[id];
    return next;
  });
  const category = categories.find((c) => c.id === categoryId);

  useEffect(() => {
    const ref = (params.get("ref") ?? "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 60);
    if (ref) { try { window.localStorage.setItem(REF_KEY, ref); } catch { /* storage unavailable */ } }
  }, [params]);
  useEffect(() => { document.title = lang === "tj" ? "Визиткаи рақамӣ дар 1 дақиқа — Vizora" : lang === "ru" ? "Цифровая визитка за 1 минуту — Vizora" : "Digital business card in 1 minute — Vizora"; }, [lang]);
  useEffect(() => { void startRepository.categories().then(setCategories); }, []);
  useEffect(() => {
    if (phase !== "form" || (inTelegram && !miniKey)) return;
    try {
      const { password: _password, ...rest } = form;
      (miniKey ? sessionStorage : localStorage).setItem(miniKey ?? DRAFT_KEY, JSON.stringify({ form: rest, designIdx, step, reached, promo } satisfies Draft));
    } catch { /* storage unavailable or full */ }
  }, [form, designIdx, step, reached, phase, promo, inTelegram, miniKey]);
  useEffect(() => {
    if (!user && step === t.steps.length - 1) setReached(true);
  }, [step, user, t.steps.length]);
  useEffect(() => {
    setError("");
    const mobile = window.matchMedia("(max-width: 880px)").matches;
    const timer = window.setTimeout(() => {
      if (!mobile) inputRef.current?.focus({ preventScroll: true });
      else if (panelRef.current) {
        const bounds = panelRef.current.getBoundingClientRect();
        if (bounds.bottom > window.innerHeight || bounds.top < 0)
          panelRef.current.scrollIntoView({ behavior: "instant", block: "nearest" });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [step, phase]);
  useEffect(() => {
    // the category follows the profession until the person picks one
    if (plan === "personal" || categoryId || !categories.length) return;
    const guess = categories.find((c) => c.slug === guessCategorySlug(form.profession));
    if (guess) setCategoryId(guess.id);
  }, [plan, categories, categoryId, form.profession]);

  const set = <K extends keyof StartForm>(key: K, value: StartForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const go = (dir: number) => setDesignIdx((i) => (i + dir + freeCardDesigns.length) % freeCardDesigns.length);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    // Buttons must receive their own click, even on touch screens.
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest("button")) return;
    swipe.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.isPrimary && swipe.current !== null) setDrag(Math.max(-12, Math.min(12, (e.clientX - swipe.current) / 5)));
  };
  const endSwipe = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || swipe.current === null) return;
    const distance = e.clientX - swipe.current;
    if (e.type === "pointerup" && Math.abs(distance) > 40) go(distance < 0 ? 1 : -1);
    swipe.current = null;
    setDrag(0);
  };

  const tiktok = tiktokHandle(form.tiktok);
  const invalidTikTok = Boolean(form.tiktok.trim() && !tiktok);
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
      case 5: return !invalidTikTok && (form.tgMode === "nick" || form.tgSame || !form.tgPhone || digits(form.tgPhone).length === 9);
      case 6: return form.consent;
      case 7: return EMAIL_RE.test(form.email.trim()) && !isUnreliableMail(form.email) && form.password.length >= 8;
      default: return true;
    }
  }, [step, form, invalidTikTok]);

  /** Fills the page from a card the person already saved (they came back later). */
  const adoptCard = (card: StartCard) => {
    const phone = digits(card.contacts?.phone ?? "");
    const wa = digits(card.contacts?.whatsapp ?? "");
    const tg = String(card.contacts?.telegram ?? "");
    setForm((f) => ({
      ...f,
      fullName: card.fullName || f.fullName,
      profession: card.position || f.profession,
      city: card.city || f.city,
      about: card.about || f.about,
      photo: card.photo || f.photo,
      phone: phone || f.phone,
      waSame: !wa || wa === phone,
      whatsapp: wa && wa !== phone ? wa : f.whatsapp,
      tgMode: tg.startsWith("+") ? "phone" : "nick",
      telegram: tg.startsWith("+") ? f.telegram : tg.replace(/^@/, ""),
      tgSame: tg.startsWith("+") ? digits(tg) === phone : f.tgSame,
      tgPhone: tg.startsWith("+") && digits(tg) !== phone ? digits(tg) : f.tgPhone,
      instagram: String(card.contacts?.instagram ?? f.instagram),
      tiktok: String(card.contacts?.tiktok ?? f.tiktok)
    }));
    setCardSlug(card.slug);
  };

  /** Decides where the person is: paying, under review, done, or still filling in. */
  const route = (s: StartState) => {
    if (inTelegram && s.card && ["pending", "approved", "suspended"].includes(s.card.status)) { navigate("/telegram/", { replace: true }); return; }
    if (s.card && !(miniKey && draft && params.get("edit") === "1")) adoptCard(s.card);
    if (s.order && ["payment_pending", "payment_review"].includes(s.order.status)) {
      setOrder(s.order); setPhase("sent"); return;
    }
    if (s.card && ["pending", "approved", "suspended"].includes(s.card.status)) { setPhase("exists"); return; }
    if (miniKey && params.get("edit") === "1" && s.card?.status === "draft") {
      setStep(Math.max(0, draft?.step ?? 0));
      return;
    }
    if (s.card) {
      setRejection(s.order?.status === "rejected" ? (s.order.rejection || " ") : "");
      setPhase("plans");
    }
  };

  /**
   * Saves the card into the person's own account (a private draft) and moves on
   * to the plans. The card reaches the administrator only with a receipt.
   */
  const finish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    setBusy(true);
    try {
      const photo = await inviteRepository.uploadPhoto(form.photo);
      let ref = "";
      try { if (!inTelegram) ref = window.localStorage.getItem(REF_KEY) ?? ""; } catch { /* storage unavailable */ }
      const saved = await startRepository.saveCard({
        fullName: form.fullName, profession: form.profession, city: form.city, about: form.about,
        phone: "992" + digits(form.phone),
        whatsapp: form.waSame ? "" : "992" + digits(form.whatsapp),
        telegram: hasTelegram ? telegramValue : "",
        instagram: form.instagram.trim().replace(/^@/, ""),
        tiktok,
        language: lang, design: design.key, photo: photo.startsWith("http") ? photo : "",
        slug: createSlug(form.fullName) || "card", ref
      });
      if (miniKey) { try { sessionStorage.removeItem(miniKey); } catch { /* storage unavailable */ } }
      else if (!inTelegram) clearDraft();
      setReached(false);
      setPendingEmail("");
      setCardSlug(saved.slug);
      if (photo.startsWith("http")) set("photo", photo);
      if (saved.state === "exists") {
        const s = await startRepository.state();
        if (s) route(s); else setPhase("exists");
        return;
      }
      setPayer((p) => ({ customerName: p.customerName || form.fullName.trim(), phone: p.phone || "+992 " + fmtPhone(form.phone), payerName: p.payerName || form.fullName.trim() }));
      setPhase("plans");
    } catch (e) {
      const key = (e as Error).message as keyof typeof t.errors;
      setError(t.errors[key] ?? t.errors.unknown);
      // the account exists now, so the person goes back to the step to fix
      setPendingEmail("");
      setStep(key === "bad_name" ? 0 : key === "bad_profession" ? 2 : key === "bad_phone" || key === "bad_whatsapp" ? 4 : 6);
    } finally {
      finishing.current = false;
      setBusy(false);
    }
  };

  // A signed-in visitor: pick up where they left off.
  useEffect(() => {
    if (!user) return;
    let alive = true;
    void startRepository.state().then(async (s) => {
      if (!alive || !s || finishing.current) return;
      const draft = inTelegram ? null : readDraft();
      if (draft?.reached && (!s.card || ["draft", "changes_requested", "rejected"].includes(s.card.status)) && !(s.order && ["payment_pending", "payment_review"].includes(s.order.status))) {
        // they filled the form, then signed in (Google sends them away and back)
        await finish();
        return;
      }
      route(s);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (phase !== "pay") return;
    setPayer((p) => ({
      customerName: p.customerName || form.fullName.trim(),
      phone: p.phone || (digits(form.phone).length === 9 ? "+992 " + fmtPhone(form.phone) : ""),
      payerName: p.payerName || form.fullName.trim()
    }));
  }, [phase, form.fullName, form.phone]);

  const next = async () => {
    if (!canNext) {
      if (step === 0) setError(t.errors.bad_name);
      if (step === 4 || step === 5) setError(step === 5 && invalidTikTok ? t.tiktokHint : t.errors.bad_phone);
      if (step === 6) setError(t.errors.consent_required);
      if (step === 7 && isUnreliableMail(form.email)) setError(unreliableMailNotice[lang]);
      return;
    }
    if (step < total - 1) { setStep(step + 1); return; }
    if (user) { await finish(); return; }
    setBusy(true);
    try {
      if (!supabase) throw new Error("unknown");
      const email = form.email.trim().toLowerCase();
      const { data: signUp, error: signUpError } = await supabase.auth.signUp({
        email,
        password: form.password,
        options: { data: { full_name: form.fullName.trim() }, emailRedirectTo: authRedirectUrl("/start") }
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
      setBusy(false);
      await finish();
    } catch (e) {
      const key = (e as Error).message as keyof typeof t.errors;
      setError(t.errors[key] ?? t.errors.unknown);
      setBusy(false);
    }
  };

  const confirmCode = async () => {
    if (!supabase || code.length !== 6 || busy) return;
    setBusy(true); setError("");
    try {
      const { data, error: otpError } = await supabase.auth.verifyOtp({ email: pendingEmail, token: code, type: "signup" });
      if (otpError || !data.session) throw new Error("bad_code");
      await refreshSession();
      setBusy(false);
      await finish();
    } catch (e) {
      const key = (e as Error).message as keyof typeof t.errors;
      setError(t.errors[key] ?? t.errors.bad_code);
      setBusy(false);
    }
  };

  const resendCode = async () => {
    if (!supabase || resendLeft || busy) return;
    setBusy(true); setError("");
    const { error: resendError } = await supabase.auth.resend({ type: "signup", email: pendingEmail, options: { emailRedirectTo: authRedirectUrl("/start") } });
    setBusy(false);
    if (resendError) setError(t.errors.unknown);
    else setResendLeft(60);
  };

  const copyWallet = async (value: string) => {
    try { await navigator.clipboard.writeText(value); } catch { /* clipboard unavailable: the number stays on screen */ }
    setCopiedNote(true);
    window.setTimeout(() => setCopiedNote(false), 5000);
  };

  const pay = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!receiptFile || busy) return;
    if (plan !== "personal" && !categoryId) { setError(t.errors.category_required); setPhase("plans"); return; }
    setBusy(true); setError("");
    try {
      const created = await startRepository.submitPayment({
        customerName: payer.customerName, phone: payer.phone, plan, payerName: payer.payerName,
        receiptFile, withNfc: nfc && nfcQty > 0, nfcItems: Object.entries(basket).map(([design, qty]) => ({ design, qty })), categoryId: plan !== "personal" ? categoryId : null
      });
      setOrder(created);
      setReceiptFile(null);
      setPhase("sent");
      startRepository.track("sent");
    } catch (e) {
      const key = (e as Error).message as keyof typeof t.errors;
      setError(t.errors[key] ?? t.errors.unknown);
    } finally {
      setBusy(false);
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing || busy || done || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    if (pendingEmail) void confirmCode();
    else if (step >= 0) void next();
  };

  useEffect(() => {
    if (resendLeft < 1) return;
    const timer = window.setTimeout(() => setResendLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendLeft]);

  useEffect(() => {
    startRepository.track("visit");
    if (step >= 0) startRepository.track("started");
    if (step >= 0 && step === total - 1) startRepository.track("form_done");
    if (pendingEmail) startRepository.track("code_sent");
    if (phase === "plans") startRepository.track("plans");
    if (phase === "pay") startRepository.track("pay");
  }, [step, phase, pendingEmail, total]);

  const progress = phase === "sent" || phase === "exists" ? 100 : phase === "pay" ? 94 : phase === "plans" ? 86 : step < 0 ? 0 : Math.round(((step + 1) / total) * 80);
  const pageStyle = { "--c1": design.c1, "--c2": design.c2, "--acc": design.accent } as CSSProperties;
  const planName = (p: string) => (p === "pro" ? t.planPro : p === "specialist" ? t.planSpecialist : t.planPersonal);

  return (
    <main className={`free-page${festive ? " ny-page" : ""}`} style={pageStyle} onKeyDown={onKey}>
      <div className="free-bg" aria-hidden>
        <i /><i />
      </div>
      {festive && <NewYearSnow />}

      <header className="free-top">
        <Link to={inTelegram ? "/telegram/" : "/"} aria-label="Vizora"><BrandLogo light /></Link>
        {intro && !user && <Link className="start-login" to="/login" state={{ from: "/start" }}>{t.login}</Link>}
        <div className="free-lang" role="group" aria-label="Language">
          {(["tj", "ru", "en"] as Lang[]).map((l) => (
            <button key={l} type="button" className={l === lang ? "on" : ""} onClick={() => setLang(l)} aria-pressed={l === lang} aria-label={l} title={l === "tj" ? "Тоҷикӣ" : l === "ru" ? "Русский" : "English"}><Flag code={l} /></button>
          ))}
        </div>
      </header>

      {!intro && <div className="free-progress" aria-hidden><span style={{ width: String(progress) + "%" }} /></div>}

      <section className={`free-wrap phase-${phase} ${intro ? "start-hero" : ""}`}>
        {intro && (
          <div className="start-intro">
            <h1>{t.heroTitle} <span>{t.heroTime}</span></h1>
            <p>{t.heroText}</p>
          </div>
        )}
        <div className="free-card-zone">
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPhoto} />
          <article className={`free-window ${done ? "done" : ""} ${step < 0 ? "intro" : ""}`}>
            {!intro && <div className="free-window-head">
              <span><small>{t.kicker}</small><strong>{form.fullName.trim() || "Vizora.tj"}</strong></span>
              <span className="free-window-flags"><Flag code="tj" /><Flag code="ru" /><Flag code="en" /></span>
            </div>}
            <div className="free-cover" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={endSwipe} onPointerCancel={endSwipe}>
              <div className="free-cover-img">
                <div key={design.key} className="free-cover-layer" style={{ transform: "translateX(" + drag + "px)" }}>
                  <FreeCover design={design.key} />
                </div>
              </div>
              {!done && (<>
                {intro ? (
                  <span className="start-cover-name" aria-live="polite">{t.cover} · {design.name[lang]}</span>
                ) : (
                  <div className="free-bars">{freeCardDesigns.map((d, i) => <i key={d.key} className={i === designIdx ? "on" : ""} />)}</div>
                )}
                <button type="button" className="free-cover-nav l" onClick={() => go(-1)} aria-label={t.previousCover}><ChevronLeft size={21} /></button>
                <button type="button" className="free-cover-nav r" onClick={() => go(1)} aria-label={t.nextCover}><ChevronRight size={21} /></button>
              </>)}
              <button type="button" className="free-photo" onClick={pickPhoto} aria-label={t.photo}>
                {form.photo ? <img src={form.photo} alt="" /> : <span>{form.fullName.trim() ? initials(form.fullName) : <Camera size={26} />}</span>}
                <i>{form.photo ? <Camera size={14} /> : <Plus size={15} strokeWidth={3} />}</i>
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
                <em className={tiktok ? "on" : ""}><TikTokIcon size={20} /></em>
              </div>
              <div className="free-acts">
                <span className={digits(form.phone).length ? "on" : ""}><Phone size={16} />{t.call}</span>
                <span className="on"><Share2 size={16} />{t.shareCard}</span>
              </div>
              <div className="free-save"><UserPlus size={17} /> {t.save}</div>
            </div>
          </article>
          {false && (
            <div className="start-covers" role="group" aria-label={t.cover}>
              {freeCardDesigns.map((d, index) => (
                <button type="button" key={d.key} aria-pressed={index === designIdx}
                  title={d.name[lang]} aria-label={d.name[lang]} onClick={() => setDesignIdx(index)}>
                  <img src={coverPhotos[d.key]} alt="" draggable={false} />
                  {index === designIdx && <Check size={16} strokeWidth={3} />}
                </button>
              ))}
            </div>
          )}
        </div>

        {pendingEmail && phase === "form" ? (
          <div className="free-panel free-code">
            <h1>{t.codeTitle}</h1>
            <p className="free-hint">{t.codeText} <strong>{pendingEmail}</strong></p>
            <input className="free-input free-code-input" value={code} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" autoFocus onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
            {error && <div className="free-error" role="alert">{error}</div>}
            <div className="free-actions">
              <button type="button" className="free-ghost" onClick={() => { setPendingEmail(""); setError(""); setStep(total - 1); }}>{t.codeChange}</button>
              <button type="button" className={`free-btn ${code.length === 6 ? "" : "dim"}`} disabled={busy || code.length !== 6} onClick={() => void confirmCode()}>{busy ? t.sending : t.codeConfirm} <ArrowRight size={18} /></button>
            </div>
            <button type="button" className="free-resend" disabled={busy || resendLeft > 0} onClick={() => void resendCode()}>{resendLeft ? `${t.codeResend} (${resendLeft})` : t.codeResend}</button>
          </div>
        ) : phase === "plans" ? (
          <div className={`free-panel start-plans${promo ? " ny-promo" : ""}`} ref={panelRef}>
            <span className="free-badge"><Check size={15} /> {t.readyBadge}</span>
            <h1>{t.readyTitle}</h1>
            <p className="free-hint">{t.readyText}</p>
            {rejection && <div className="free-error">{t.rejected}{rejection.trim() ? `: ${rejection.trim()}` : ""}</div>}
            <div className="start-plan-list" role="radiogroup">
              {(promo ? (["personal"] as const) : (["personal", "specialist", "pro"] as const)).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={plan === p} className={`start-plan ${plan === p ? "on" : ""}`} onClick={() => { setPlan(p); setError(""); }}>
                  {p === "specialist" && <span className="start-plan-best">{t.best}</span>}
                  <span className="start-plan-head">
                    <i>{plan === p && <Check size={14} />}</i>
                    <b>{planName(p)}</b>
                    <strong>{promo ? NEW_YEAR_PROMO_PRICE : START_PRICES[p]} <small>{t.perYear}</small></strong>
                  </span>
                  <span className="start-plan-text">{p === "pro" ? t.planProText : p === "specialist" ? t.planSpecialistText : t.planPersonalText}</span>
                  <span className="start-plan-month">{t.perMonth.replace("{x}", monthly(promo ? NEW_YEAR_PROMO_PRICE : START_PRICES[p]))}</span>
                </button>
              ))}
            </div>
            {plan !== "personal" && (
              <label className="start-field">
                <span>{t.category}</span>
                <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setError(""); }}>
                  <option value="">{t.categoryPick}</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name[lang]}</option>)}
                </select>
                {category?.requiresLicense && <small>{t.licenseNote}</small>}
              </label>
            )}
            {!inTelegram && !promo && <Link className="start-company" to="/organizations">
              <span><b>{t.companyTitle}</b><small>{t.companyText}</small></span><ArrowRight size={16} />
            </Link>}
            <button type="button" className={`free-toggle start-nfc ${nfc ? "on" : ""}`} aria-expanded={nfc} onClick={() => { setNfc((v) => !v); setError(""); }}>
              <i>{nfc && <Check size={14} />}</i>
              <span><b>+ {t.nfcTitle}</b><small>{t.nfcText}</small></span>
              <ChevronDown size={20} className="start-nfc-chevron" />
            </button>
            {nfc && (
              <div className="start-nfc-shop">
                <div className="start-nfc-tiers" aria-label="Цены">
                  {t.nfcTiers.map((tier, i) => (
                    <span key={tier} className={(i === 0 && nfcQty > 0 && nfcQty < 3) || (i === 1 && nfcQty >= 3 && nfcQty < 5) || (i === 2 && nfcQty >= 5) ? "on" : ""}>{tier}</span>
                  ))}
                </div>
                <small className="start-nfc-hint">{t.nfcPick}</small>
                <div className="start-nfc-grid">
                  {nfcCardDesigns.map((d) => {
                    const q = basket[d.id] ?? 0;
                    return (
                      <div key={d.id} className={`start-nfc-item ${q ? "on" : ""}`}>
                        <button type="button" className="start-nfc-pic" onClick={() => setQty(d.id, q + 1)} aria-label={`${t.nfcAdd}: ${d.title[lang]}`}>
                          <img src={d.image} alt="" loading="lazy" />
                          {q > 0 && <em>{q}</em>}
                        </button>
                        <span className="start-nfc-name">{d.title[lang]}</span>
                        {q > 0 ? (
                          <span className="start-nfc-qty">
                            <button type="button" onClick={() => setQty(d.id, q - 1)} aria-label="−"><Minus size={15} /></button>
                            <b>{q}</b>
                            <button type="button" onClick={() => setQty(d.id, q + 1)} aria-label="+" disabled={q >= 20}><Plus size={15} /></button>
                          </span>
                        ) : (
                          <button type="button" className="start-nfc-add" onClick={() => setQty(d.id, 1)}><Plus size={14} /> {t.nfcAdd}</button>
                        )}
                      </div>
                    );
                  })}
                </div>
                {nfcQty > 0 && (
                  <div className="start-nfc-sum">
                    <span>{t.nfcChosen.replace("{n}", String(nfcQty)).replace("{s}", String(nfcQty * nfcUnit))}{nfcSaved > 0 && <em className="start-nfc-save">−{nfcSaved} {t.currency}</em>}</span>
                    <small>{Object.entries(basket).map(([id, n]) => `${nfcCardDesigns.find((d) => d.id === id)?.title[lang] ?? id} × ${n}`).join(" · ")}</small>
                  </div>
                )}
              </div>
            )}
            <div className="start-total"><span>{t.total}</span><strong>{due} {t.currency}</strong></div>
            {error && <div className="free-error" role="alert">{error}</div>}
            <div className="free-actions">
              <button type="button" className="free-ghost" onClick={() => { setPhase("form"); setStep(0); }}><ArrowLeft size={18} /> {t.editCard}</button>
              <button type="button" className={`free-btn ${plan !== "personal" && !categoryId ? "dim" : ""}`} onClick={() => {
                if (plan !== "personal" && !categoryId) { setError(t.errors.category_required); return; }
                if (nfc && nfcQty === 0) { setError(t.errors.nfc_empty); return; }
                setError(""); setPhase("pay");
              }}>{t.toPay} <ArrowRight size={18} /></button>
            </div>
          </div>
        ) : phase === "pay" ? (
          <div className="free-panel start-pay" ref={panelRef}>
            <h1>{t.payTitle}</h1>
            <p className="free-hint">{t.payText}</p>
            <div className="start-amount">
              <span>{t.amount}</span>
              <strong>{due} {t.currency}</strong>
              <small>{planName(plan)} {price}{nfcSum ? ` + ${t.nfcShort} ${nfcQty} ${t.nfcPcs} ${nfcSum}` : ""}</small>
            </div>
            <div className="start-wallets">
              {([["dc", t.walletDc, WALLETS.dc, t.openDc], ["alif", t.walletAlif, WALLETS.alif, t.openAlif]] as const).map(([app, label, number, open]) => (
                <div key={app} className={`start-wallet ${app}`}>
                  <span className="start-bank-logo"><img src={app === "dc" ? "/banks/dc-bank.svg" : "/banks/alif.svg"} alt={app === "dc" ? "Dushanbe City Bank" : "Alif"} width={74} height={app === "dc" ? 32 : 36} /></span>
                  <span className="start-wallet-id"><small>{label}</small><b>{fmtWallet(number)}</b></span>
                  <div className={`start-wallet-actions${isMobile() ? "" : " solo"}`}>
                    <button type="button" className="start-wallet-copy" aria-label={`${t.copy} ${number}`} title={t.copy} onClick={() => void copyWallet(number)}><Copy size={16} /> <span>{t.copy}</span></button>
                    {isMobile() && <a className="start-wallet-open" href={walletLink(app)} onClick={() => void copyWallet(number)} rel="noreferrer">{open} <ArrowRight size={15} /></a>}
                  </div>
                </div>
              ))}
            </div>
            {copiedNote ? <div className="start-copied"><Check size={15} /> {t.copied}</div> : !isMobile() && <p className="free-note">{t.desktopHint}</p>}
            <form className="start-pay-form" onSubmit={(e) => void pay(e)}>
              <label><span>{t.customer}</span><input className="free-input" required minLength={2} maxLength={100} value={payer.customerName} onChange={(e) => setPayer((p) => ({ ...p, customerName: e.target.value }))} /></label>
              <label><span>{t.phoneLabel}</span><input className="free-input" required inputMode="tel" value={payer.phone} placeholder="+992" onChange={(e) => setPayer((p) => ({ ...p, phone: e.target.value }))} /></label>
              <label><span>{t.payer}</span><input className="free-input" required minLength={2} maxLength={100} value={payer.payerName} placeholder={t.payerHint} onChange={(e) => setPayer((p) => ({ ...p, payerName: e.target.value }))} /></label>
              <label className={`start-receipt ${receiptFile ? "on" : ""}`}>
                <Upload size={22} />
                <b>{receiptFile ? receiptFile.name : t.receipt}</b>
                <small>{t.receiptHint}</small>
                <input type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  e.target.value = "";
                  if (file && file.size > 5 * 1024 * 1024) { setError(t.errors.receipt_size); setReceiptFile(null); return; }
                  if (file && !["image/png", "image/jpeg", "application/pdf"].includes(file.type)) { setError(t.errors.receipt_type); setReceiptFile(null); return; }
                  setError(""); setReceiptFile(file);
                }} />
              </label>
              {error && <div className="free-error" role="alert">{error}</div>}
              <div className="free-actions">
                <button type="button" className="free-ghost" onClick={() => { setError(""); setPhase("plans"); }}><ArrowLeft size={18} /> {t.back}</button>
                <button type="submit" className={`free-btn ${receiptFile ? "" : "dim"}`} disabled={busy || !receiptFile}>{busy ? t.sending : t.submitPay} <ArrowRight size={18} /></button>
              </div>
            </form>
          </div>
        ) : phase === "sent" ? (
          <div className="free-panel free-done" ref={panelRef}>
            <div className="free-burst" aria-hidden>{Array.from({ length: 18 }).map((_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div>
            <h1>{t.sentTitle}</h1>
            <p>{t.sentText}</p>
            {order && (
              <div className="start-order">
                <small>{t.orderNo}</small>
                <b>{order.number}</b>
                <span>{planName(order.plan)} {order.amount}{order.nfc ? ` + ${t.nfcShort} ${order.nfcAmount}` : ""} <i>=&nbsp;{order.amount + order.nfcAmount}&nbsp;{t.currency}</i></span>
              </div>
            )}
            <Link className="free-btn start-wide" to={inTelegram ? "/telegram/" : "/dashboard"}>{t.openCabinet} <ArrowRight size={18} /></Link>
            {!inTelegram && <a className="free-cta wa start-ref" href={`/invite?lang=${lang}`}>
              <span className="ico"><Gift size={24} /></span><span><b>{t.inviteTitle}</b><small>{t.inviteText}</small></span><span className="start-ref-go" aria-label={t.inviteBtn}><ArrowRight size={20} /></span>
            </a>}
          </div>
        ) : phase === "exists" ? (
          <div className="free-panel free-done" ref={panelRef}>
            <h1>{t.existsTitle}</h1>
            <p>{t.existsText}</p>
            <div className="start-exists-actions">
              {cardSlug && <Link className="free-btn" to={`/card/${encodeURIComponent(cardSlug)}`}>{t.openCard} <ArrowRight size={18} /></Link>}
              <Link className="free-btn free-btn-soft" to={inTelegram ? "/telegram/" : "/dashboard"}>{t.openCabinet}</Link>
            </div>
            {!inTelegram && <a className="free-cta wa start-ref" href={`/invite?lang=${lang}`}>
              <span className="ico"><Gift size={24} /></span><span><b>{t.inviteTitle}</b><small>{t.inviteText}</small></span><span className="start-ref-go" aria-label={t.inviteBtn}><ArrowRight size={20} /></span>
            </a>}
          </div>
        ) : step < 0 ? (
          <div className="start-action">
            {festive ? (
              <button type="button" className="ny-promo-btn" onClick={() => { setPromoFlow(true); setStep(0); }}>
                <NewYearHero />
                <span>
                  <b>{t.promoAction}</b>
                  <small>{t.planPersonal} · {NEW_YEAR_PROMO_PRICE} {t.currency} {t.promoUntil}</small>
                </span>
                <ArrowRight size={21} />
              </button>
            ) : (
              <button type="button" className="free-btn" onClick={() => setStep(0)}>{t.send} <ArrowRight size={19} /></button>
            )}
          </div>
        ) : (
          <div className="free-panel" key={step} ref={panelRef}>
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
              {inTelegram && <TelegramPhone fill={(v) => { if (/^\+992\d{9}$/.test(v)) set("phone", digits(v)); else setError(t.errors.bad_phone); }} />}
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
              <label className="free-social-head free-social-gap" htmlFor="start-tiktok"><TikTokIcon size={22} /><b>TikTok</b></label>
              <div className="free-phone">
                <input id="start-tiktok" value={form.tiktok} placeholder="@username / tiktok.com/@username"
                  autoCapitalize="none" autoCorrect="off" spellCheck={false}
                  aria-invalid={invalidTikTok && Boolean(error)}
                  onChange={(e) => { set("tiktok", e.target.value.trim()); setError(""); }}
                  onBlur={() => { if (tiktok) set("tiktok", "@" + tiktok); }} />
              </div>
            </>)}

            {step === 6 && (<>
              <textarea ref={(el) => { inputRef.current = el; }} className="free-input free-area" value={form.about} placeholder={t.steps[6].ph} maxLength={150} onChange={(e) => set("about", e.target.value)} />
              <div className="free-left">{150 - form.about.length}</div>
              <button type="button" className={`free-toggle ${form.consent ? "on" : ""}`} onClick={() => set("consent", !form.consent)}><i>{form.consent && <Check size={14} />}</i>{t.consent}</button>
            </>)}

            {step === 7 && (
              <div className="free-account">
                <SocialAuthButtons
                  language={lang}
                  only={["google", "telegram"]}
                  next="/start"
                  onSignedIn={() => { setBusy(true); void finish().finally(() => setBusy(false)); }}
                />
                <input ref={(el) => { inputRef.current = el; }} className="free-input" type="email" inputMode="email" autoComplete="email" value={form.email} placeholder={t.steps[7].ph} maxLength={120} onChange={(e) => set("email", e.target.value)} />
                <div className="free-pass">
                  <input className="free-input" type={showPassword ? "text" : "password"} autoComplete="new-password" value={form.password} placeholder={t.passwordPh} maxLength={72} onChange={(e) => set("password", e.target.value)} />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={t.passwordPh}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </div>
                <p className="free-note"><UserPlus size={14} /> {t.accountNote}</p>
                <p className="free-note">{t.haveAccount} <Link to="/login" state={{ from: "/start" }}>{t.enter}</Link></p>
              </div>
            )}

            {error && <div className="free-error" role="alert">{error}</div>}

            <div className="free-actions">
              <button type="button" className="free-ghost" onClick={() => setStep(step - 1)}><ArrowLeft size={18} /> {t.back}</button>
              {(step === 5 && canNext && !hasTelegram && !form.instagram && !form.tiktok) || (step === 1 && !form.photo) ? (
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
      {intro && !inTelegram && <StartTrust lang={lang} />}
    </main>
  );
}
