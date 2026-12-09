export const CREDENTIALS_EMAIL_STORAGE_KEY = "rawdah.credentials.email";
<<<<<<< HEAD

const ARABIC_TO_LATIN: Record<string, string> = {
  ا: "a", أ: "a", إ: "i", آ: "a", ٱ: "a", ب: "b", ت: "t", ث: "th", ج: "j", ح: "h", خ: "kh",
  د: "d", ذ: "dh", ر: "r", ز: "z", س: "s", ش: "sh", ص: "s", ض: "d", ط: "t", ظ: "z", ع: "a",
  غ: "gh", ف: "f", ق: "q", ك: "k", ک: "k", ل: "l", م: "m", ن: "n", ه: "h", ة: "h", و: "w",
  ؤ: "w", ي: "y", ئ: "y", ى: "a", ء: "", "ـ": "",
};

function emailSlug(value: string) {
  const latin = Array.from(value.normalize("NFD").replace(/\p{Diacritic}/gu, ""), (char) => ARABIC_TO_LATIN[char] ?? char).join("");
  return latin.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 40);
}

/** Account label is the first name; the email is firstname-lastname@gmail.com. */
export function accountFromFullName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? "";
  const lastName = parts.length > 1 ? parts[parts.length - 1] : "";
  const firstSlug = emailSlug(firstName);
  const lastSlug = emailSlug(lastName);
  const local = [firstSlug, lastSlug].filter(Boolean).join("-") || "pilgrim";
  return { label: firstName.slice(0, 100), identifier: `${local}@gmail.com` };
}
=======
export const CREDENTIALS_PENDING_STORAGE_KEY = "rawdah.credentials.pending";
>>>>>>> 8c4a492 (Add credential verification endpoint and update user model for verification status)
