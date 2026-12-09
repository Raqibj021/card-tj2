/**
 * Apple's mail service loses our confirmation letters far more often than the
 * rest: of the people who signed up with an iCloud address, only one in three
 * ever got the code, while Gmail let almost everyone through. Until the
 * platform sends from its own domain with a proper signature, the form turns
 * such an address away and points at the sign-in buttons, which need no letter
 * at all. Better to redirect someone in two seconds than to lose them at a
 * code that never arrives.
 */
const UNRELIABLE = new Set(["icloud.com", "me.com", "mac.com"]);

export function mailDomainOf(email: string) {
  return email.trim().toLowerCase().split("@")[1] ?? "";
}

export function isUnreliableMail(email: string) {
  return UNRELIABLE.has(mailDomainOf(email));
}

export const unreliableMailNotice = {
  ru: "На адреса iCloud наши письма с кодом часто не доходят. Укажите другую почту — например Gmail — или войдите через Telegram или Google: там письмо не нужно.",
  tj: "Номаҳои мо бо рамз ба нишонаҳои iCloud аксаран намерасанд. Почтаи дигар нависед — масалан Gmail — ё тавассути Telegram ё Google ворид шавед: он ҷо нома лозим нест.",
  en: "Our code letters often do not reach iCloud addresses. Use another mailbox — Gmail, for example — or sign in with Telegram or Google, where no letter is needed."
} as const;
