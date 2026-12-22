import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { useApp } from "../context/AppContext";
import { NEW_YEAR_PROMO_PRICE, newYearPromoActive } from "../lib/startRepository";
import { NewYearHero } from "./NewYearDecor";

const copy = {
  ru: { promo: "Новогодняя акция", text: `Личная визитка за ${NEW_YEAR_PROMO_PRICE} сомони до 31 декабря`, go: "Создать по акции", greet: "С Новым годом!", greetText: "Vizora желает вам успехов в новом году", start: "Создать визитку" },
  tj: { promo: "Аксияи Соли нав", text: `Визиткаи шахсӣ ба ${NEW_YEAR_PROMO_PRICE} сомонӣ то 31 декабр`, go: "Сохтан бо аксия", greet: "Соли нав муборак!", greetText: "Vizora ба шумо дар соли нав муваффақият орзу мекунад", start: "Сохтани визитка" },
  en: { promo: "New Year offer", text: `Personal card for ${NEW_YEAR_PROMO_PRICE} somoni until 31 December`, go: "Get the offer", greet: "Happy New Year!", greetText: "Vizora wishes you success in the new year", start: "Create a card" }
} as const;

/** Festive announcement on the home page: the offer until 31 December, then a greeting until 5 January. */
export default function NewYearHomeBanner() {
  const { language } = useApp();
  const t = copy[language];
  const promo = newYearPromoActive();
  return (
    <Link className="ny-home-banner" to={promo ? "/new-year" : "/start"}>
      <NewYearHero />
      <span className="ny-home-banner-text"><b>{promo ? t.promo : t.greet}</b><small>{promo ? t.text : t.greetText}</small></span>
      <span className="ny-home-banner-go"><span>{promo ? t.go : t.start}</span><ArrowRight size={16} /></span>
    </Link>
  );
}
