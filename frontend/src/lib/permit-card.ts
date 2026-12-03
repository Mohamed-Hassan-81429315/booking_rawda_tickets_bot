import { PERIOD_AR, shortDate } from "@/lib/utils";

export type PermitCardData = {
  reference: string;
  slot_date: string;
  slot_period: string;
  visitors: number;
  source: string;
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("تعذّر تحميل رمز QR"));
    img.src = src;
  });
}

export async function buildPermitCardBlob(
  p: PermitCardData,
  name: string,
  qrUrl: string,
  locale = "ar",
  t: (source: string) => string = (source) => source,
): Promise<Blob> {
  const width = 720;
  const height = 960;
  const pixelRatio = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * pixelRatio;
  canvas.height = height * pixelRatio;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("تعذّر إنشاء صورة التصريح");
  context.scale(pixelRatio, pixelRatio);

  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#14403a";
  context.fillRect(0, 0, width, 120);
  context.textAlign = "center";
  context.direction = ["ar", "ur", "ky"].includes(locale) ? "rtl" : "ltr";
  context.fillStyle = "#ffffff";
  context.font = `700 38px ${font}`;
  context.fillText(t("تصريح الروضة الشريفة"), width / 2, 76);
  context.fillStyle = "#14403a";
  context.font = `700 44px ${font}`;
  context.fillText(name.toUpperCase(), width / 2, 200, width - 80);
  context.fillStyle = "#5b6b67";
  context.font = `500 28px ${font}`;
  context.fillText(
    `${shortDate(p.slot_date, locale)} · ${t(PERIOD_AR[p.slot_period] ?? p.slot_period)} · ${p.visitors.toLocaleString(locale)} ${t("زائر")}`,
    width / 2,
    252,
    width - 80,
  );

  const qrTop = p.source === "Nusk" ? 300 : 300;
  if (p.source === "Nusk") {
    context.fillStyle = "#fff3dc";
    context.fillRect(170, 272, 380, 40);
    context.fillStyle = "#684c12";
    context.font = `600 19px ${font}`;
    context.fillText(t("تصريح تم إنشاؤه من نسك"), width / 2, 299);
  }

  const qrImage = await loadImage(qrUrl);
  context.strokeStyle = "#d5dcd9";
  context.lineWidth = 2;
  context.strokeRect(110, qrTop, 500, 500);
  context.drawImage(qrImage, 130, qrTop + 20, 460, 460);
  context.direction = "ltr";
  context.fillStyle = "#5b6b67";
  context.font = "500 28px ui-monospace, monospace";
  context.fillText(p.reference, width / 2, 870);

  return await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("تعذّر إنشاء صورة التصريح"))), "image/png");
  });
}
