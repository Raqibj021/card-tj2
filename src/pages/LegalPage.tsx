import { useEffect } from "react";
import Footer from "../components/layout/Footer";
import { useApp } from "../context/AppContext";

/**
 * Privacy policy and terms of use. Both documents live on real pages because
 * Google and Facebook require public links to them before a sign-in app can
 * leave testing, and people signing up deserve to read them anyway.
 */

type Section = { h: string; p: string[] };
type Doc = { label: string; title: string; updated: string; intro: string; sections: Section[] };

const CONTACT_EMAIL = "vizora.platform.tj@gmail.com";
const CONTACT_PHONE = "+992 177 44 55 11";
const UPDATED = "09.12.2026";

const privacy: Record<"ru" | "tj" | "en", Doc> = {
  ru: {
    label: "Документы Vizora",
    title: "Политика конфиденциальности",
    updated: `Редакция от ${UPDATED}`,
    intro:
      "Vizora.tj — платформа электронных визиток в Таджикистане. Этот документ объясняет простым языком, какие данные мы получаем, зачем они нужны и что вы можете с ними сделать.",
    sections: [
      {
        h: "1. Какие данные мы собираем",
        p: [
          "Данные визитки, которые вы вводите сами: имя и фамилия, профессия или должность, организация, город, описание, фотография, телефон, WhatsApp, Telegram, Instagram и другие контакты.",
          "Данные аккаунта: адрес электронной почты и пароль. Пароль хранится только в зашифрованном виде — мы его не видим и восстановить не можем.",
          "Если вы входите через Google, Facebook или Telegram, мы получаем от этих сервисов только имя, адрес почты (кроме Telegram, который почту не передаёт) и фотографию профиля. Доступа к вашей переписке, контактам, публикациям или друзьям у нас нет.",
          "Технические данные: IP-адрес, тип устройства и браузера, открытые страницы. Они нужны для защиты от злоупотреблений и для статистики."
        ]
      },
      {
        h: "2. Зачем мы их используем",
        p: [
          "Чтобы создать вашу визитку и показывать её по ссылке и QR-коду.",
          "Чтобы вы могли войти в личный кабинет и редактировать свои данные.",
          "Чтобы показать визитку в каталоге специалистов, если вы этого не запретили в настройках.",
          "Чтобы связаться с вами по вопросам модерации, оплаты и поддержки.",
          "Чтобы улучшать сервис: понимать, какие разделы нужны людям, а какие мешают."
        ]
      },
      {
        h: "3. Что становится публичным",
        p: [
          "Содержимое визитки открыто любому, у кого есть ссылка или QR-код — в этом и смысл электронной визитки. Вы сами решаете, какие контакты туда поместить.",
          "Адрес электронной почты аккаунта, пароль и технические данные не публикуются никогда.",
          "Видимость визитки и её присутствие в каталоге вы в любой момент меняете в личном кабинете."
        ]
      },
      {
        h: "4. Кому мы передаём данные",
        p: [
          "Поставщикам инфраструктуры, без которых сайт не работает: Supabase (база данных и вход) и Cloudflare (хостинг и защита). Они обрабатывают данные по нашему поручению.",
          "Государственным органам — только по законному требованию.",
          "Мы не продаём и не передаём ваши данные рекламодателям и другим третьим лицам."
        ]
      },
      {
        h: "5. Хранение и защита",
        p: [
          "Данные передаются по защищённому соединению HTTPS, пароли хранятся в виде необратимых хэшей, доступ к базе ограничен правилами на уровне строк.",
          "Данные хранятся, пока существует ваш аккаунт. После удаления аккаунта мы удаляем их в течение 30 дней, кроме случаев, когда закон требует хранить их дольше."
        ]
      },
      {
        h: "6. Ваши права",
        p: [
          "Вы можете в любой момент изменить или удалить содержимое визитки, скрыть её из каталога или удалить аккаунт целиком.",
          "Если что-то не получается сделать самостоятельно, напишите нам — мы выполним запрос на доступ, исправление или удаление данных в разумный срок.",
          "Вы вправе отозвать согласие на обработку данных; это означает удаление аккаунта и визитки."
        ]
      },
      {
        h: "7. Cookie и хранилище браузера",
        p: [
          "Мы используем только те файлы, без которых сайт не работает: они хранят вашу сессию входа и язык интерфейса.",
          "Рекламных и отслеживающих cookie сторонних сетей на сайте нет."
        ]
      },
      {
        h: "8. Дети",
        p: [
          "Сервис предназначен для людей старше 16 лет. Если вы узнали, что визитку создал ребёнок младше, сообщите нам — мы удалим её."
        ]
      },
      {
        h: "9. Изменения",
        p: [
          "Мы можем обновлять эту политику. Дата редакции указана вверху страницы; существенные изменения мы объявляем на сайте."
        ]
      },
      {
        h: "10. Связь с нами",
        p: [
          `Почта: ${CONTACT_EMAIL}`,
          `Телефон и WhatsApp: ${CONTACT_PHONE}`,
          "Instagram: @vizora.tj"
        ]
      }
    ]
  },
  tj: {
    label: "Ҳуҷҷатҳои Vizora",
    title: "Сиёсати махфият",
    updated: `Таҳрири ${UPDATED}`,
    intro:
      "Vizora.tj — платформаи визиткаҳои электронӣ дар Тоҷикистон. Ин ҳуҷҷат бо забони содда мефаҳмонад, ки мо кадом маълумотро мегирем, барои чӣ онҳо лозиманд ва шумо бо онҳо чӣ карда метавонед.",
    sections: [
      {
        h: "1. Мо кадом маълумотро ҷамъ мекунем",
        p: [
          "Маълумоти визитка, ки шумо худатон ворид мекунед: ному насаб, касб ё вазифа, ташкилот, шаҳр, тавсиф, сурат, телефон, WhatsApp, Telegram, Instagram ва дигар тамосҳо.",
          "Маълумоти ҳисоб: нишонаи почтаи электронӣ ва парол. Парол танҳо дар шакли рамзгузоришуда нигоҳ дошта мешавад — мо онро намебинем ва барқарор карда наметавонем.",
          "Агар шумо тавассути Google, Facebook ё Telegram ворид шавед, мо аз ин хизматҳо танҳо ном, нишонаи почта (ғайр аз Telegram, ки почта намедиҳад) ва сурати профилро мегирем. Ба мукотиба, тамосҳо, нашрҳо ё дӯстони шумо дастрасӣ надорем.",
          "Маълумоти техникӣ: суроғаи IP, навъи дастгоҳ ва браузер, саҳифаҳои кушодашуда. Онҳо барои ҳифз аз сӯиистифода ва омор лозиманд."
        ]
      },
      {
        h: "2. Барои чӣ мо онҳоро истифода мебарем",
        p: [
          "Барои сохтани визиткаи шумо ва нишон додани он тавассути пайванд ва рамзи QR.",
          "Барои он ки шумо ба кабинети шахсӣ ворид шуда, маълумоти худро таҳрир карда тавонед.",
          "Барои нишон додани визитка дар феҳристи мутахассисон, агар шумо инро дар танзимот манъ накарда бошед.",
          "Барои тамос бо шумо оид ба масъалаҳои модератсия, пардохт ва дастгирӣ.",
          "Барои беҳтар кардани хизмат: фаҳмидани он, ки кадом бахшҳо ба одамон лозиманд."
        ]
      },
      {
        h: "3. Чӣ ошкоро мешавад",
        p: [
          "Мундариҷаи визитка ба ҳар касе, ки пайванд ё рамзи QR дорад, кушода аст — маънои визиткаи электронӣ ҳамин аст. Шумо худатон қарор медиҳед, ки кадом тамосҳоро дар он ҷойгир кунед.",
          "Нишонаи почтаи ҳисоб, парол ва маълумоти техникӣ ҳеҷ гоҳ нашр намешаванд.",
          "Намоёнии визитка ва мавҷудияти онро дар феҳрист шумо дар ҳар лаҳза дар кабинет тағйир дода метавонед."
        ]
      },
      {
        h: "4. Мо ба кӣ маълумот медиҳем",
        p: [
          "Ба таъминкунандагони инфрасохтор, ки бе онҳо сайт кор намекунад: Supabase (пойгоҳи додаҳо ва воридшавӣ) ва Cloudflare (ҳостинг ва ҳифз). Онҳо маълумотро бо супориши мо коркард мекунанд.",
          "Ба мақомоти давлатӣ — танҳо бо талаби қонунӣ.",
          "Мо маълумоти шуморо ба таблиғдиҳандагон ва шахсони сеюм намефурӯшем ва намедиҳем."
        ]
      },
      {
        h: "5. Нигоҳдорӣ ва ҳифз",
        p: [
          "Маълумот тавассути пайвасти ҳифзшудаи HTTPS интиқол дода мешавад, паролҳо дар шакли хэши бебозгашт нигоҳ дошта мешаванд, дастрасӣ ба пойгоҳи додаҳо бо қоидаҳои сатҳи сатр маҳдуд аст.",
          "Маълумот то он даме нигоҳ дошта мешавад, ки ҳисоби шумо вуҷуд дорад. Пас аз нест кардани ҳисоб мо онҳоро дар давоми 30 рӯз нест мекунем, ғайр аз ҳолатҳое, ки қонун нигоҳдории дарозтарро талаб мекунад."
        ]
      },
      {
        h: "6. Ҳуқуқҳои шумо",
        p: [
          "Шумо метавонед дар ҳар лаҳза мундариҷаи визиткаро тағйир диҳед ё нест кунед, онро аз феҳрист пинҳон кунед ё ҳисобро пурра нест кунед.",
          "Агар чизе худатон иҷро карда натавонед, ба мо нависед — мо дархости дастрасӣ, ислоҳ ё нест кардани маълумотро дар мӯҳлати оқилона иҷро мекунем.",
          "Шумо ҳақ доред розигии худро бозпас гиред; ин маънои нест кардани ҳисоб ва визиткаро дорад."
        ]
      },
      {
        h: "7. Cookie ва анбори браузер",
        p: [
          "Мо танҳо он файлҳоеро истифода мебарем, ки бе онҳо сайт кор намекунад: онҳо сессияи воридшавӣ ва забони интерфейсро нигоҳ медоранд.",
          "Дар сайт cookie-и таблиғотӣ ва пайгирикунандаи шабакаҳои бегона вуҷуд надорад."
        ]
      },
      {
        h: "8. Кӯдакон",
        p: [
          "Хизмат барои шахсони аз 16 сола боло пешбинӣ шудааст. Агар шумо фаҳмед, ки визиткаро кӯдаки хурдсол сохтааст, ба мо хабар диҳед — мо онро нест мекунем."
        ]
      },
      {
        h: "9. Тағйирот",
        p: [
          "Мо метавонем ин сиёсатро нав кунем. Санаи таҳрир дар болои саҳифа нишон дода шудааст; тағйироти муҳимро мо дар сайт эълон мекунем."
        ]
      },
      {
        h: "10. Тамос бо мо",
        p: [
          `Почта: ${CONTACT_EMAIL}`,
          `Телефон ва WhatsApp: ${CONTACT_PHONE}`,
          "Instagram: @vizora.tj"
        ]
      }
    ]
  },
  en: {
    label: "Vizora documents",
    title: "Privacy policy",
    updated: `Revision of ${UPDATED}`,
    intro:
      "Vizora.tj is a digital business card platform in Tajikistan. This document explains in plain language what data we receive, why we need it and what you can do about it.",
    sections: [
      {
        h: "1. What we collect",
        p: [
          "Card details you enter yourself: full name, profession or position, organization, city, description, photo, phone, WhatsApp, Telegram, Instagram and other contacts.",
          "Account details: your email address and password. The password is stored only in encrypted form — we cannot see it or recover it.",
          "If you sign in with Google, Facebook or Telegram, we receive only your name, email address (Telegram does not share one) and profile photo. We have no access to your messages, contacts, posts or friends.",
          "Technical data: IP address, device and browser type, pages opened. We use it to prevent abuse and to understand how the site is used."
        ]
      },
      {
        h: "2. Why we use it",
        p: [
          "To build your card and display it through its link and QR code.",
          "To let you sign in to your dashboard and edit your own details.",
          "To show your card in the specialist directory, unless you turn that off.",
          "To contact you about moderation, payment and support.",
          "To improve the service by understanding which parts people actually need."
        ]
      },
      {
        h: "3. What becomes public",
        p: [
          "The content of your card is open to anyone holding its link or QR code — that is the point of a digital business card. You decide which contacts to put on it.",
          "Your account email, password and technical data are never published.",
          "You can change your card's visibility and its presence in the directory at any time in your dashboard."
        ]
      },
      {
        h: "4. Who we share it with",
        p: [
          "Infrastructure providers the site cannot run without: Supabase (database and sign-in) and Cloudflare (hosting and protection). They process the data on our instructions.",
          "Public authorities, only on a lawful request.",
          "We do not sell or pass your data to advertisers or other third parties."
        ]
      },
      {
        h: "5. Storage and security",
        p: [
          "Data travels over HTTPS, passwords are kept as irreversible hashes, and database access is restricted by row-level rules.",
          "We keep your data while your account exists. After you delete the account we erase it within 30 days, except where the law requires longer retention."
        ]
      },
      {
        h: "6. Your rights",
        p: [
          "You may change or delete your card's content, hide it from the directory, or delete your account entirely, at any time.",
          "If something cannot be done on your own, write to us and we will handle a request for access, correction or deletion within a reasonable time.",
          "You may withdraw your consent to processing; that means deleting your account and card."
        ]
      },
      {
        h: "7. Cookies and browser storage",
        p: [
          "We use only what the site needs to work: your sign-in session and your interface language.",
          "There are no advertising or third-party tracking cookies on this site."
        ]
      },
      {
        h: "8. Children",
        p: [
          "The service is intended for people aged 16 and over. If you learn that a card was created by a younger child, tell us and we will remove it."
        ]
      },
      {
        h: "9. Changes",
        p: [
          "We may update this policy. The revision date is shown at the top of the page; material changes are announced on the site."
        ]
      },
      {
        h: "10. Contact us",
        p: [`Email: ${CONTACT_EMAIL}`, `Phone and WhatsApp: ${CONTACT_PHONE}`, "Instagram: @vizora.tj"]
      }
    ]
  }
};

const terms: Record<"ru" | "tj" | "en", Doc> = {
  ru: {
    label: "Документы Vizora",
    title: "Пользовательское соглашение",
    updated: `Редакция от ${UPDATED}`,
    intro:
      "Соглашение описывает правила пользования платформой Vizora.tj. Создавая аккаунт или визитку, вы соглашаетесь с этими правилами.",
    sections: [
      {
        h: "1. О сервисе",
        p: [
          "Vizora.tj предоставляет электронные визитки: страницу специалиста или организации с контактами, ссылку и QR-код, личный кабинет для редактирования, каталог специалистов и сопутствующие услуги, включая NFC-карты."
        ]
      },
      {
        h: "2. Аккаунт",
        p: [
          "Указывайте настоящие данные: визитка нужна, чтобы вас нашли и узнали.",
          "Вы отвечаете за сохранность пароля и за действия, совершённые под вашим аккаунтом. Если подозреваете чужой доступ, смените пароль и напишите нам.",
          "Один человек ведёт один личный аккаунт. Организации регистрируются отдельно."
        ]
      },
      {
        h: "3. Что размещать нельзя",
        p: [
          "Чужие персональные данные без согласия человека, чужие фотографии и логотипы без права их использовать.",
          "Ложные сведения о себе, своей должности, образовании или организации.",
          "Оскорбления, угрозы, разжигание вражды, материалы для взрослых, рекламу запрещённых товаров и услуг, а также всё, что нарушает законодательство Республики Таджикистан.",
          "Мы проверяем визитки перед публикацией и вправе отклонить визитку, скрыть её или заблокировать аккаунт, объяснив причину."
        ]
      },
      {
        h: "4. Тарифы и оплата",
        p: [
          "Часть возможностей доступна бесплатно, часть — по тарифу. Действующие условия и акции указаны на страницах тарифов и услуг.",
          "Оплата принимается способами, перечисленными на сайте. Услуга считается оказанной с момента публикации визитки или передачи NFC-карты.",
          "Если услуга не была оказана по нашей вине, напишите нам — мы вернём оплату или продлим срок."
        ]
      },
      {
        h: "5. Права на материалы",
        p: [
          "Текст, фотографии и логотипы, которые вы загружаете, остаются вашими. Размещая их, вы разрешаете нам показывать их на платформе, в каталоге и в предпросмотре ссылки.",
          "Дизайн, код, шаблоны визиток и название Vizora принадлежат платформе; копировать их для собственного сервиса нельзя."
        ]
      },
      {
        h: "6. Ответственность",
        p: [
          "Сервис предоставляется «как есть». Мы стараемся, чтобы сайт работал без перерывов, но не гарантируем полного отсутствия сбоев.",
          "За достоверность сведений в визитке отвечает её владелец. Мы не являемся стороной ваших договорённостей с людьми, которые нашли вас через Vizora."
        ]
      },
      {
        h: "7. Прекращение",
        p: [
          "Вы можете удалить визитку и аккаунт в любой момент через личный кабинет.",
          "Мы можем прекратить обслуживание аккаунта при грубом или повторном нарушении этих правил."
        ]
      },
      {
        h: "8. Изменения и право",
        p: [
          "Мы можем обновлять соглашение; дата редакции указана вверху страницы.",
          "К отношениям применяется законодательство Республики Таджикистан. Спорные вопросы мы стараемся решить перепиской, а при невозможности — в суде по месту нахождения платформы."
        ]
      },
      {
        h: "9. Связь с нами",
        p: [`Почта: ${CONTACT_EMAIL}`, `Телефон и WhatsApp: ${CONTACT_PHONE}`, "Instagram: @vizora.tj"]
      }
    ]
  },
  tj: {
    label: "Ҳуҷҷатҳои Vizora",
    title: "Созишномаи истифодабаранда",
    updated: `Таҳрири ${UPDATED}`,
    intro:
      "Созишнома қоидаҳои истифодаи платформаи Vizora.tj-ро тавсиф мекунад. Бо сохтани ҳисоб ё визитка шумо бо ин қоидаҳо розӣ мешавед.",
    sections: [
      {
        h: "1. Дар бораи хизмат",
        p: [
          "Vizora.tj визиткаҳои электронӣ пешниҳод мекунад: саҳифаи мутахассис ё ташкилот бо тамосҳо, пайванд ва рамзи QR, кабинети шахсӣ барои таҳрир, феҳристи мутахассисон ва хизматҳои иловагӣ, аз ҷумла кортҳои NFC."
        ]
      },
      {
        h: "2. Ҳисоб",
        p: [
          "Маълумоти ҳақиқӣ нависед: визитка барои он лозим аст, ки шуморо ёбанд ва шиносанд.",
          "Шумо барои ҳифзи парол ва амалҳое, ки бо ҳисоби шумо анҷом дода мешаванд, ҷавобгар ҳастед. Агар гумон кунед, ки касе дастрасӣ пайдо кардааст, паролро иваз кунед ва ба мо нависед.",
          "Як шахс як ҳисоби шахсӣ дорад. Ташкилотҳо алоҳида сабт мешаванд."
        ]
      },
      {
        h: "3. Чиро ҷойгир кардан мумкин нест",
        p: [
          "Маълумоти шахсии дигарон бе розигии онҳо, суратҳо ва логотипҳои бегона бе ҳуқуқи истифодаи онҳо.",
          "Маълумоти дурӯғ дар бораи худ, вазифа, таҳсил ё ташкилоти худ.",
          "Таҳқир, таҳдид, барангехтани адоват, маводи калонсолон, таблиғи молу хизматҳои мамнӯъ ва ҳар он чизе, ки қонунгузории Ҷумҳурии Тоҷикистонро вайрон мекунад.",
          "Мо визиткаҳоро пеш аз нашр месанҷем ва ҳақ дорем визиткаро рад кунем, пинҳон кунем ё ҳисобро маҳдуд кунем бо шарҳи сабаб."
        ]
      },
      {
        h: "4. Тарофаҳо ва пардохт",
        p: [
          "Як қисми имкониятҳо ройгон, қисми дигар бо тарофа дастрас аст. Шартҳо ва аксияҳои амалкунанда дар саҳифаҳои тарофа ва хизматҳо нишон дода шудаанд.",
          "Пардохт бо тарзҳои дар сайт нишондодашуда қабул карда мешавад. Хизмат аз лаҳзаи нашри визитка ё супоридани корти NFC иҷрошуда ҳисобида мешавад.",
          "Агар хизмат бо гуноҳи мо иҷро нашуда бошад, ба мо нависед — мо пардохтро бармегардонем ё мӯҳлатро дароз мекунем."
        ]
      },
      {
        h: "5. Ҳуқуқ ба мавод",
        p: [
          "Матн, суратҳо ва логотипҳое, ки шумо бор мекунед, аз они шумо боқӣ мемонанд. Бо ҷойгир кардани онҳо шумо ба мо иҷозат медиҳед, ки онҳоро дар платформа, феҳрист ва пешнамоиши пайванд нишон диҳем.",
          "Тарҳ, код, қолибҳои визитка ва номи Vizora ба платформа тааллуқ доранд; нусхабардории онҳо барои хизмати худ манъ аст."
        ]
      },
      {
        h: "6. Масъулият",
        p: [
          "Хизмат «чӣ хеле ки ҳаст» пешниҳод мешавад. Мо кӯшиш мекунем, ки сайт бе танаффус кор кунад, аммо набудани пурраи нуқсонҳоро кафолат дода наметавонем.",
          "Барои дурустии маълумоти визитка соҳиби он ҷавобгар аст. Мо тарафи созишҳои шумо бо одамоне, ки шуморо тавассути Vizora ёфтаанд, нестем."
        ]
      },
      {
        h: "7. Қатъ кардан",
        p: [
          "Шумо метавонед визитка ва ҳисобро дар ҳар лаҳза тавассути кабинет нест кунед.",
          "Мо метавонем хизматрасонии ҳисобро ҳангоми вайронкунии ҷиддӣ ё такрории ин қоидаҳо қатъ кунем."
        ]
      },
      {
        h: "8. Тағйирот ва қонун",
        p: [
          "Мо метавонем созишномаро нав кунем; санаи таҳрир дар болои саҳифа нишон дода шудааст.",
          "Ба муносибатҳо қонунгузории Ҷумҳурии Тоҷикистон татбиқ мешавад. Масъалаҳои баҳсиро мо кӯшиш мекунем бо мукотиба ҳал кунем, ва ҳангоми имконнопазирӣ — дар суди маҳалли ҷойгиршавии платформа."
        ]
      },
      {
        h: "9. Тамос бо мо",
        p: [`Почта: ${CONTACT_EMAIL}`, `Телефон ва WhatsApp: ${CONTACT_PHONE}`, "Instagram: @vizora.tj"]
      }
    ]
  },
  en: {
    label: "Vizora documents",
    title: "Terms of use",
    updated: `Revision of ${UPDATED}`,
    intro:
      "These terms describe the rules for using the Vizora.tj platform. By creating an account or a card you agree to them.",
    sections: [
      {
        h: "1. About the service",
        p: [
          "Vizora.tj provides digital business cards: a page for a specialist or organization with their contacts, a link and a QR code, a dashboard for editing it, a specialist directory and related services including NFC cards."
        ]
      },
      {
        h: "2. Your account",
        p: [
          "Enter real details: a card exists so that people can find and recognise you.",
          "You are responsible for keeping your password safe and for actions taken under your account. If you suspect someone else has access, change the password and write to us.",
          "One person keeps one personal account. Organizations register separately."
        ]
      },
      {
        h: "3. What must not be published",
        p: [
          "Other people's personal data without their consent, and photos or logos you have no right to use.",
          "False claims about yourself, your position, your education or your organization.",
          "Insults, threats, incitement of hatred, adult material, advertising of prohibited goods and services, and anything that breaks the law of the Republic of Tajikistan.",
          "We review cards before publication and may reject a card, hide it or restrict an account, giving the reason."
        ]
      },
      {
        h: "4. Plans and payment",
        p: [
          "Some features are free and some are paid. Current conditions and offers are stated on the plan and services pages.",
          "Payment is accepted by the methods listed on the site. A service counts as delivered once the card is published or the NFC card is handed over.",
          "If a service was not delivered through our fault, write to us and we will refund the payment or extend the term."
        ]
      },
      {
        h: "5. Rights to material",
        p: [
          "The text, photos and logos you upload remain yours. By placing them here you allow us to display them on the platform, in the directory and in link previews.",
          "The design, code, card templates and the Vizora name belong to the platform and may not be copied for a service of your own."
        ]
      },
      {
        h: "6. Liability",
        p: [
          "The service is provided as is. We work to keep the site running without interruption but cannot guarantee that no failures will occur.",
          "The owner of a card is responsible for the accuracy of what it says. We are not a party to your arrangements with people who found you through Vizora."
        ]
      },
      {
        h: "7. Ending the relationship",
        p: [
          "You may delete your card and your account at any time from your dashboard.",
          "We may stop serving an account after a serious or repeated breach of these rules."
        ]
      },
      {
        h: "8. Changes and governing law",
        p: [
          "We may update these terms; the revision date is shown at the top of the page.",
          "The law of the Republic of Tajikistan applies. We try to settle disputes by correspondence and, failing that, in the court at the platform's location."
        ]
      },
      {
        h: "9. Contact us",
        p: [`Email: ${CONTACT_EMAIL}`, `Phone and WhatsApp: ${CONTACT_PHONE}`, "Instagram: @vizora.tj"]
      }
    ]
  }
};

export default function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
  const { language } = useApp();
  const content = (doc === "privacy" ? privacy : terms)[language];

  useEffect(() => {
    document.title = `${content.title} — Vizora.tj`;
  }, [content.title]);

  return (
    <>
      <main className="legal-page">
        <div className="site-container py-14 md:py-20">
          <div className="section-heading">
            <span className="section-label">{content.label}</span>
            <h1>{content.title}</h1>
            <p>{content.intro}</p>
          </div>
          <p className="legal-updated">{content.updated}</p>
          <article className="legal-body">
            {content.sections.map((section) => (
              <section key={section.h}>
                <h2>{section.h}</h2>
                {section.p.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </section>
            ))}
          </article>
        </div>
      </main>
      <Footer />
    </>
  );
}
