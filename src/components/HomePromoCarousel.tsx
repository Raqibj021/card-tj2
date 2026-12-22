import { ArrowRight, BadgeCheck, Gift, QrCode, ShieldCheck, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useApp } from "../context/AppContext";
import { NEW_YEAR_PROMO_PRICE, newYearPromoActive } from "../lib/startRepository";
import { NewYearHero } from "./NewYearDecor";
import "./NewYearDecor.css";

const nyCopy = {
  ru: { eyebrow: "Новогодняя акция", title: `Личная визитка за ${NEW_YEAR_PROMO_PRICE} сомони`, text: "Ссылка, QR-код и NFC. Акция действует до 31 декабря.", action: "Создать по акции" },
  tj: { eyebrow: "Аксияи Соли нав", title: `Визиткаи шахсӣ ба ${NEW_YEAR_PROMO_PRICE} сомонӣ`, text: "Пайванд, QR-код ва NFC. Аксия то 31 декабр амал мекунад.", action: "Сохтан бо аксия" },
  en: { eyebrow: "New Year offer", title: `Personal card for ${NEW_YEAR_PROMO_PRICE} somoni`, text: "Link, QR code and NFC. The offer runs until 31 December.", action: "Get the offer" }
} as const;

const slideCopy = {
  ru: [
    {
      eyebrow: "Скоро официальный запуск",
      title: "Все контакты в одной ссылке",
      text: "Электронные визитки для специалистов, команд и организаций Таджикистана.",
      action: "Создать визитку"
    },
    {
      eyebrow: "Знакомьтесь быстрее",
      title: "Делитесь профилем по QR-коду",
      text: "Телефон, мессенджеры, соцсети, адрес и сайт доступны без установки приложения.",
      action: "Открыть каталог"
    },
    {
      eyebrow: "Всегда актуально",
      title: "Обновляйте контакты в любое время",
      text: "Обновите профиль один раз — новые контакты сразу увидят все ваши клиенты.",
      action: "Узнать больше"
    },
    {
      eyebrow: "Цифровая визитка за 1 минуту",
      title: "Ссылка, QR-код и NFC — от 20 сомони в год",
      text: "Ответьте на несколько вопросов — визитка готова. Специалист в каталоге — 50 сомони в год, NFC-карта — 45 сомони.",
      action: "Создать за 1 минуту",
    }
  ],
  tj: [
    {
      eyebrow: "Оғози расмӣ ба наздикӣ",
      title: "Ҳамаи тамосҳо дар як пайванд",
      text: "Варақаҳои рақамӣ барои мутахассисон, гурӯҳҳо ва ташкилотҳои Тоҷикистон.",
      action: "Сохтани варақа"
    },
    {
      eyebrow: "Зудтар шинос шавед",
      title: "Профилро бо QR-код мубодила кунед",
      text: "Телефон, паёмрасонҳо, шабакаҳои иҷтимоӣ, суроға ва сомона бе барнома дастрасанд.",
      action: "Кушодани феҳрист"
    },
    {
      eyebrow: "Ҳамеша нав",
      title: "Тамосҳоро ҳар вақт нав кунед",
      text: "Профилро як бор нав кунед — ҳамаи муштариён маълумоти навро мебинанд.",
      action: "Маълумоти бештар"
    },
    {
      eyebrow: "Визиткаи рақамӣ дар 1 дақиқа",
      title: "Пайванд, QR-код ва NFC — аз 20 сомонӣ дар як сол",
      text: "Ба чанд савол ҷавоб диҳед — визитка тайёр. Мутахассис дар феҳрист — 50 сомонӣ дар як сол, корти NFC — 45 сомонӣ.",
      action: "Дар 1 дақиқа сохтан",
    }
  ],
  en: [
    {
      eyebrow: "Official launch coming soon",
      title: "Every contact in one link",
      text: "Digital business cards for professionals, teams and organizations in Tajikistan.",
      action: "Create a card"
    },
    {
      eyebrow: "Connect faster",
      title: "Share your profile by QR code",
      text: "Phone, messengers, social media, address and website with no app required.",
      action: "Open directory"
    },
    {
      eyebrow: "Always up to date",
      title: "Update your contacts anytime",
      text: "Update once and every client immediately sees your current contacts.",
      action: "Learn more"
    },
    {
      eyebrow: "Digital card in 1 minute",
      title: "Link, QR code and NFC — from 20 somoni a year",
      text: "Answer a few questions and your card is ready. Specialist in the directory — 50 somoni a year, NFC card — 45 somoni.",
      action: "Create in 1 minute",
    }
  ]
} as const;

const icons = [Smartphone, QrCode, ShieldCheck, Gift];

export default function HomePromoCarousel() {
  const { language } = useApp();
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const ny = newYearPromoActive();
  const slides = ny ? [nyCopy[language], ...slideCopy[language]] : slideCopy[language];
  const shift = ny ? 1 : 0;

  useEffect(() => {
    if (hovered || focused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % slides.length), 6200);
    return () => window.clearTimeout(timer);
  }, [active, focused, hovered, slides.length]);

  return (
    <section
      className="home-promo-carousel"
      aria-roledescription="carousel"
      aria-label="Vizora"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div className="home-promo-stage">
        {slides.map((slide, index) => {
          const isNy = ny && index === 0;
          const base = index - shift;
          const Icon = isNy ? Gift : icons[base];
          const isOffer = !isNy && index === slides.length - 1;
          return (
            <article
              className={`home-promo-slide ${isNy ? "home-promo-slide-ny" : `home-promo-slide-${base + 1}`}${active === index ? " is-active" : ""}${isOffer ? " is-offer" : ""}`}
              inert={active !== index}
              key={slide.title}
            >
              <div className="home-promo-photo" aria-hidden="true" />
              <div className="home-promo-overlay" aria-hidden="true" />
              <div className="home-promo-content">
                {isNy ? <NewYearHero /> : <span className="home-promo-icon"><Icon size={19} /></span>}
                <div>
                  <span className="home-promo-eyebrow">{slide.eyebrow}</span>
                  <h2>{slide.title}</h2>
                  <p>{slide.text}</p>
                </div>
                <Link
                  to={isNy ? "/new-year" : base === 1 ? "/directory" : base === 2 ? "/services" : isOffer ? "/start" : "/create"}
                  className={isOffer || isNy ? "home-promo-action home-promo-action-offer" : "home-promo-action"}
                >
                  {isOffer && <BadgeCheck size={17} />}
                  {slide.action}
                  {!isOffer && <ArrowRight size={16} />}
                </Link>
              </div>
            </article>
          );
        })}
      </div>
      <div className="home-promo-controls">
        {slides.map((slide, index) => (
          <button
            type="button"
            aria-pressed={active === index}
            aria-label={slide.eyebrow}
            className={active === index ? "is-active" : ""}
            onClick={() => setActive(index)}
            key={slide.eyebrow}
          ><span /></button>
        ))}
      </div>
    </section>
  );
}
