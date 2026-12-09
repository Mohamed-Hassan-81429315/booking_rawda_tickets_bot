"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BadgeCheck, CircleX, FileCheck2, Search, ShieldCheck } from "lucide-react";
import { BrandPanel } from "@/components/brand-panel";
import { SiteHeader } from "@/components/landing/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorText } from "@/components/error-text";
import { useCreateAccount } from "@/hooks/use-api";
import { ApiError, api } from "@/lib/api";
import { countryFlagEmoji, ISO_COUNTRY_CODES } from "@/lib/countries";
import { accountFromFullName } from "@/lib/credentials";
import { translateCredentials, useLocale } from "@/lib/locale";
import { useAuth } from "@/store/auth";
import { api } from "@/lib/api";

type ValidationResult = "accepted" | "refused";

function normalizeDocumentNumber(value: string) {
  return value
    .trim()
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

function normalizeCountryText(value: string, locale: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase(locale);
}

export default function CredentialsPage() {
  const { t, locale } = useLocale();
  const router = useRouter();
  const token = useAuth((state) => state.token);
  const setToken = useAuth((state) => state.setToken);
<<<<<<< HEAD
  const createAccount = useCreateAccount();
=======
>>>>>>> 8c4a492 (Add credential verification endpoint and update user model for verification status)
  const tc = (source: string) => translateCredentials(locale, source) ?? t(source);
  const confirmationDialog = useRef<HTMLDialogElement>(null);
  const continueRequest = useRef(0);
  const [passportNumber, setPassportNumber] = useState("");
  const [visaNumber, setVisaNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [country, setCountry] = useState("");
  const [countryQuery, setCountryQuery] = useState("");
  const [countryListOpen, setCountryListOpen] = useState(false);
  const [activeCountryIndex, setActiveCountryIndex] = useState(-1);
  const [countryNames, setCountryNames] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [continueDialogOpen, setContinueDialogOpen] = useState(false);
<<<<<<< HEAD
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [accountError, setAccountError] = useState<unknown>(null);
=======
  const [watchPromptOpen, setWatchPromptOpen] = useState(false);
  const [payload, setPayload] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [requestFailed, setRequestFailed] = useState(false);
>>>>>>> 8c4a492 (Add credential verification endpoint and update user model for verification status)

  useEffect(() => {
    const dialog = confirmationDialog.current;
    if (!dialog) return;
    if (continueDialogOpen && !dialog.open) dialog.showModal();
    if (!continueDialogOpen && dialog.open) dialog.close();
  }, [continueDialogOpen]);

  useEffect(() => {
    const displayNames = new Intl.DisplayNames([locale], { type: "region" });
    setCountryNames(Object.fromEntries(
      ISO_COUNTRY_CODES.map((code) => [code, displayNames.of(code) ?? code]),
    ));
  }, [locale]);

  useEffect(() => {
    const cookie = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("site-country="));
    const detectedCountry = cookie?.slice("site-country=".length).toUpperCase();
    if (detectedCountry && ISO_COUNTRY_CODES.some((code) => code === detectedCountry)) {
      setCountry((current) => current || detectedCountry);
    }
  }, []);

  const countries = useMemo(() => {
    const options = ISO_COUNTRY_CODES.map((code) => ({ code, name: countryNames[code] ?? code }));
    return Object.keys(countryNames).length
      ? options.sort((a, b) => a.name.localeCompare(b.name, locale))
      : options;
  }, [countryNames, locale]);
  const normalizedCountryQuery = normalizeCountryText(countryQuery, locale);
  const filteredCountries = useMemo(
    () => countries.filter(({ code, name }) =>
      normalizeCountryText(name, locale).includes(normalizedCountryQuery) ||
      code.toLowerCase().includes(normalizedCountryQuery),
    ),
    [countries, locale, normalizedCountryQuery],
  );
  const selectedCountry = countries.find(({ code }) => code === country);
  const activeCountry = filteredCountries[activeCountryIndex];
  const countryInputValue = selectedCountry
    ? `${countryFlagEmoji(selectedCountry.code)} ${selectedCountry.name}`
    : countryQuery;
  const normalizedPassportNumber = normalizeDocumentNumber(passportNumber);
  const normalizedVisaNumber = normalizeDocumentNumber(visaNumber);
  const normalizedName = fullName.trim().normalize("NFC");
  const passportValid = /^[A-Za-z0-9]{5,20}$/.test(normalizedPassportNumber);
  const visaValid = /^[A-Za-z0-9/-]{4,25}$/.test(normalizedVisaNumber);
  const nameValid =
    normalizedName.length <= 100 &&
    /^[\p{L}\p{M}\s.'’\-]+$/u.test(normalizedName) &&
    (normalizedName.match(/\p{L}/gu)?.length ?? 0) >= 2;
  const countryValid = ISO_COUNTRY_CODES.some((code) => code === country);
  const passportError = submitted && !passportValid;
  const visaError = submitted && !visaValid;
  const nameError = submitted && !nameValid;
  const countryError = submitted && !countryValid;

  function validateCredentials(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    const accepted = passportValid && visaValid && nameValid && countryValid;
    setResult(accepted ? "accepted" : "refused");
    if (accepted) {
<<<<<<< HEAD
      setAccountError(null);
=======
      setPayload({ passport_number: normalizedPassportNumber, visa_number: normalizedVisaNumber, full_name: normalizedName, country });
      setRequestFailed(false);
>>>>>>> 8c4a492 (Add credential verification endpoint and update user model for verification status)
      setContinueDialogOpen(true);
    }
  }

  async function continueToWatches() {
<<<<<<< HEAD
    const requestId = continueRequest.current + 1;
    continueRequest.current = requestId;
    setCreatingAccount(true);
    setAccountError(null);
    try {
      if (!token) {
        const { access_token: accessToken } = await api<{ access_token: string }>("/auth/guest", "POST", {
          full_name: normalizedName,
        });
        setToken(accessToken);
        if (requestId !== continueRequest.current) return;
      }

      try {
        await createAccount.mutateAsync(accountFromFullName(normalizedName));
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 409) throw error;
      }
    } catch (error) {
      if (requestId !== continueRequest.current) return;
      setAccountError(error);
      setCreatingAccount(false);
      return;
=======
    if (!payload || busy) return;
    setBusy(true);
    setRequestFailed(false);
    try {
      if (token) {
        await api("/auth/verify-credentials", "POST", payload);
      } else {
        const r = await api<{ access_token: string }>("/auth/credentials-login", "POST", payload);
        setToken(r.access_token);
      }
      setContinueDialogOpen(false);
      router.push(`/${locale}/watches?welcome=1`);
    } catch {
      setRequestFailed(true);
    } finally {
      setBusy(false);
>>>>>>> 8c4a492 (Add credential verification endpoint and update user model for verification status)
    }
    if (requestId !== continueRequest.current) return;
    setCreatingAccount(false);
    setContinueDialogOpen(false);
    router.push(`/${locale}/watch`);
  }

  function dismissContinueDialog() {
    continueRequest.current += 1;
    setCreatingAccount(false);
    setContinueDialogOpen(false);
  }

  function chooseCountry(code: string) {
    setCountry(code);
    setCountryQuery("");
    setCountryListOpen(false);
    setActiveCountryIndex(-1);
    setResult(null);
  }

  function handleCountryKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && filteredCountries.length > 0) {
      event.preventDefault();
      setCountryListOpen(true);
      setActiveCountryIndex((index) => Math.min(index + 1, filteredCountries.length - 1));
    } else if (event.key === "ArrowUp" && filteredCountries.length > 0) {
      event.preventDefault();
      setCountryListOpen(true);
      setActiveCountryIndex((index) => index <= 0 ? filteredCountries.length - 1 : index - 1);
    } else if (event.key === "Enter" && countryListOpen && filteredCountries.length > 0) {
      event.preventDefault();
      chooseCountry(filteredCountries[Math.max(activeCountryIndex, 0)].code);
    } else if (event.key === "Escape") {
      setCountryListOpen(false);
      setActiveCountryIndex(-1);
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="grid min-h-[calc(100vh-4.5rem)] lg:grid-cols-2">
        <BrandPanel
          title={tc("بيانات واضحة، وخطوة تحقق واحدة.")}
          text={tc("أدخل بيانات جواز السفر والتأشيرة والاسم والدولة لمراجعة تنسيقها قبل المتابعة.")}
        />
        <section className="relative flex items-center justify-center px-5 py-10">
          <div className="animate-fade-up w-full max-w-lg">
            <Link
              href={`/${locale}/login`}
              className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowRight className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" aria-hidden />
              {tc("العودة إلى تسجيل الدخول بالبريد الإلكتروني وكلمة المرور")}
            </Link>

            <div className="mb-6 flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <FileCheck2 className="h-6 w-6" aria-hidden />
              </span>
              <div>
                <h1 className="mb-1 text-2xl font-bold sm:text-3xl">{tc("التحقق من بيانات المعتمر")}</h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {tc("أدخل رقم جواز السفر ورقم التأشيرة واسم المعتمر والدولة كما تظهر في مستنداتك.")}
                </p>
              </div>
            </div>

            <form onSubmit={validateCredentials} noValidate className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
              <div className="space-y-1.5">
                <Label htmlFor="passport-number">{tc("رقم جواز السفر")}</Label>
                <Input
                  id="passport-number"
                  dir="ltr"
                  className="text-start uppercase tracking-wide"
                  autoComplete="off"
                  maxLength={20}
                  value={passportNumber}
                  onChange={(event) => {
                    setPassportNumber(event.target.value);
                    setResult(null);
                  }}
                  aria-invalid={passportError}
                  aria-describedby={passportError ? "passport-error" : undefined}
                  placeholder={tc("أدخل رقم الجواز")}
                  required
                />
                {passportError && (
                  <p id="passport-error" className="text-xs text-destructive">
                    {tc("أدخل رقم جواز من 5 إلى 20 حرفًا أو رقمًا إنجليزيًا دون مسافات.")}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="visa-number">{tc("رقم التأشيرة")}</Label>
                <Input
                  id="visa-number"
                  dir="ltr"
                  className="text-start tracking-wide"
                  autoComplete="off"
                  maxLength={25}
                  value={visaNumber}
                  onChange={(event) => {
                    setVisaNumber(event.target.value);
                    setResult(null);
                  }}
                  aria-invalid={visaError}
                  aria-describedby={visaError ? "visa-error" : undefined}
                  placeholder={tc("أدخل رقم التأشيرة")}
                  required
                />
                {visaError && (
                  <p id="visa-error" className="text-xs text-destructive">
                    {tc("أدخل رقم تأشيرة من 4 إلى 25 حرفًا أو رقمًا إنجليزيًا أو / أو -.")}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="full-name">{tc("اسم المعتمر")}</Label>
                <Input
                  id="full-name"
                  autoComplete="name"
                  maxLength={100}
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    setResult(null);
                  }}
                  aria-invalid={nameError}
                  aria-describedby={nameError ? "full-name-error" : undefined}
                  placeholder={tc("أدخل الاسم الكامل")}
                  required
                />
                {nameError && (
                  <p id="full-name-error" className="text-xs text-destructive">
                    {tc("أدخل اسمًا صحيحًا يتكون من حرفين على الأقل.")}
                  </p>
                )}
              </div>

              <div
                className="relative space-y-1.5"
                onBlur={(event) => {
                  const nextFocus = event.relatedTarget;
                  if (!(nextFocus instanceof Node) || !event.currentTarget.contains(nextFocus)) {
                  setCountryListOpen(false);
                  setActiveCountryIndex(-1);
                  }
                }}
              >
                <Label htmlFor="country">{tc("الدولة")}</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                  id="country"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={countryListOpen}
                  aria-controls="country-options"
                  aria-activedescendant={countryListOpen && activeCountry ? `country-option-${activeCountry.code}` : undefined}
                  autoComplete="off"
                  className="ps-10"
                  value={countryInputValue}
                  onFocus={() => setCountryListOpen(true)}
                  onChange={(event) => {
                    setCountry("");
                    setCountryQuery(event.target.value);
                    setCountryListOpen(true);
                    setActiveCountryIndex(0);
                    setResult(null);
                  }}
                  onKeyDown={handleCountryKeyDown}
                  aria-invalid={countryError}
                  aria-describedby={countryError ? "country-error" : undefined}
                  placeholder={tc("ابحث عن الدولة أو رمز الدولة")}
                  required
                  />
                </div>
                {countryListOpen && (
                  <div
                  id="country-options"
                  role="listbox"
                  aria-label={tc("الدولة")}
                  className="thin-scroll absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-card p-1 shadow-lg"
                  >
                  {filteredCountries.map(({ code, name }, index) => (
                    <button
                      key={code}
                      id={`country-option-${code}`}
                      type="button"
                      role="option"
                      aria-selected={country === code}
                      className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-start text-sm transition-colors ${
                        activeCountryIndex === index ? "bg-muted" : "hover:bg-muted"
                      }`}
                      onMouseEnter={() => setActiveCountryIndex(index)}
                      onClick={() => chooseCountry(code)}
                    >
                      <span aria-hidden>{countryFlagEmoji(code)}</span>
                      <span className="flex-1">{name}</span>
                      <span dir="ltr" className="text-xs text-muted-foreground">{code}</span>
                    </button>
                  ))}
                  {filteredCountries.length === 0 && (
                    <p role="option" aria-disabled="true" className="px-3 py-2 text-sm text-muted-foreground">
                      {tc("لا توجد دول مطابقة.")}
                    </p>
                  )}
                  </div>
                )}
                {countryError && (
                  <p id="country-error" className="text-xs text-destructive">
                    {tc("اختر دولة من القائمة.")}
                  </p>
                )}
              </div>

              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                {tc("هذا الفحص يتحقق من تنسيق البيانات و صحتها لدى نسك.")}
              </p>

              <Button type="submit" className="w-full">
                {tc("تحقق من البيانات")}
              </Button>

              <p className="text-center text-sm">
                <Link href={`/${locale}/register`} className="font-medium text-primary underline-offset-4 hover:underline">
                  {tc("إنشاء حساب جديد")}
                </Link>
              </p>

              {result && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`animate-slide-in flex items-start gap-3 rounded-xl border p-4 ${
                    result === "accepted"
                      ? "border-primary/30 bg-primary/5 text-primary"
                      : "border-destructive/30 bg-destructive/5 text-destructive"
                  }`}
                >
                  {result === "accepted" ? (
                    <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                  ) : (
                    <CircleX className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                  )}
                  <div>
                    <p className="font-semibold">
                      {result === "accepted"
                        ? tc("تم التحقق من تنسيق البيانات وقبولها")
                        : tc("تم التحقق من البيانات ورفضها")}
                    </p>
                  </div>
                </div>
              )}
            </form>
          </div>
        </section>
      </main>
      <dialog
        ref={confirmationDialog}
        aria-labelledby="format-check-title"
        aria-describedby="format-check-description"
        onCancel={(event) => {
          event.preventDefault();
          dismissContinueDialog();
        }}
        onClick={(event) => {
          if (event.target === confirmationDialog.current) dismissContinueDialog();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px]"
      >
        {continueDialogOpen && (
          <div className="animate-fade-up p-6">
            <div className="mb-4 grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary">
              <BadgeCheck className="h-5 w-5" aria-hidden />
            </div>
            <h2 id="format-check-title" className="text-lg font-semibold">
              {tc("اكتمل فحص تنسيق البيانات")}
            </h2>
            <p id="format-check-description" className="mt-2 text-sm leading-relaxed text-muted-foreground">
<<<<<<< HEAD
              {tc("تم فحص تنسيق بياناتك  و تم التحقق منها لدى نسك. يمكنك المتابعة لإنشاء مراقبة تحدد عدد الزوار والفترة المناسبة للحجز.")}
            </p>
            <div className="mt-3"><ErrorText error={accountError} /></div>
            <div className="mt-6 flex justify-end">
              <Button autoFocus disabled={creatingAccount} onClick={continueToWatches}>
                {creatingAccount ? tc("جارٍ إضافة الحساب…") : tc("متابعة لإضافة مراقبة")}
              </Button>
=======
              {tc(watchPromptOpen
                ? "حدد عدد الزوار والفترة المناسبة في صفحة المراقبة لبدء متابعة المواعيد."
                : "تم فحص تنسيق بياناتك  و تم التحقق منها لدى نسك. يمكنك المتابعة لإنشاء مراقبة تحدد عدد الزوار والفترة المناسبة للحجز.")}
            </p>
            {requestFailed && <p role="alert" className="mt-3 text-sm text-destructive">{tc("تعذّر إنشاء الحساب. حاول مرة أخرى.")}</p>}
            <div className="mt-6 flex justify-end">
              {watchPromptOpen ? (
                <Button autoFocus onClick={confirmAddWatch}>{tc("موافق")}</Button>
              ) : (
                <Button autoFocus disabled={busy} onClick={continueToWatches}>{tc("متابعة لإضافة مراقبة")}</Button>
              )}
>>>>>>> 8c4a492 (Add credential verification endpoint and update user model for verification status)
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
