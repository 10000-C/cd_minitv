export interface BrandingEnv {
  readonly VITE_BRAND_NAME?: string;
  readonly VITE_BRAND_LOGO_URL?: string;
  readonly VITE_BRAND_WORDMARK_URL?: string;
  readonly VITE_BRAND_FAVICON_URL?: string;
  readonly VITE_BRAND_TOUCH_ICON_URL?: string;
  readonly VITE_BRAND_HERO_IMAGE_URL?: string;
  readonly VITE_BRAND_QR_IMAGE_URL?: string;
  readonly VITE_BRAND_COLOR?: string;
  readonly VITE_OPERATOR_NAME?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_H5_URL?: string;
  readonly VITE_ADMIN_URL?: string;
  readonly VITE_ANDROID_APK_URL?: string;
  readonly VITE_IOS_APP_URL?: string;
  readonly VITE_GOOGLE_PLAY_URL?: string;
}

function publicUrl(value: string | undefined, key: keyof BrandingEnv): string | undefined {
  const url = value?.trim();
  if (!url) return undefined;
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("\\") && !/[\r\n]/.test(url)) return url;
  try {
    const parsed = new URL(url);
    if ((parsed.protocol === "https:" || parsed.protocol === "http:") && !parsed.username && !parsed.password) return parsed.href;
  } catch {
    // Report the configuration key rather than the potentially sensitive value.
  }
  throw new Error(`${key} must be an HTTP(S) URL or a root-relative path`);
}

declare const __PUBLIC_BRANDING__: BrandingEnv;

export function configuredBranding(fallbackIconUrl: string, baseUrl = "/") {
  return createBranding(__PUBLIC_BRANDING__, fallbackIconUrl, baseUrl);
}

export function createBranding(env: BrandingEnv, fallbackIconUrl: string, baseUrl = "/") {
  const asset = (value: string | undefined, key: keyof BrandingEnv) => {
    const path = value?.trim();
    return publicUrl(path?.startsWith("./") ? `${baseUrl}${path.slice(2)}` : path, key);
  };
  const faviconUrl = asset(env.VITE_BRAND_FAVICON_URL, "VITE_BRAND_FAVICON_URL") || fallbackIconUrl;
  const contactEmail = env.VITE_CONTACT_EMAIL?.trim() || "";
  if (contactEmail && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(contactEmail)) {
    throw new Error("VITE_CONTACT_EMAIL must be an email address");
  }
  const color = env.VITE_BRAND_COLOR?.trim() || "#B76E79";
  if (!/^#[\da-f]{6}$/i.test(color)) throw new Error("VITE_BRAND_COLOR must be a six-digit hex color");
  const channels = [1, 3, 5].map(start => parseInt(color.slice(start, start + 2), 16));
  const mix = (target: number, weight: number) => `#${channels.map(channel => Math.round(channel + (target - channel) * weight).toString(16).padStart(2, "0")).join("")}`;
  return {
    name: env.VITE_BRAND_NAME?.trim() || "Short dramas",
    logoUrl: asset(env.VITE_BRAND_LOGO_URL, "VITE_BRAND_LOGO_URL") || faviconUrl,
    wordmarkUrl: asset(env.VITE_BRAND_WORDMARK_URL, "VITE_BRAND_WORDMARK_URL"),
    faviconUrl,
    touchIconUrl: asset(env.VITE_BRAND_TOUCH_ICON_URL, "VITE_BRAND_TOUCH_ICON_URL") || faviconUrl,
    heroImageUrl: asset(env.VITE_BRAND_HERO_IMAGE_URL, "VITE_BRAND_HERO_IMAGE_URL") || "/preview-placeholder.svg",
    qrImageUrl: asset(env.VITE_BRAND_QR_IMAGE_URL, "VITE_BRAND_QR_IMAGE_URL"),
    color,
    colorRgb: channels.join(", "),
    colorBright: mix(255, 0.18),
    colorStrong: mix(0, 0.20),
    colorSoft: mix(255, 0.92),
    colorBorder: mix(255, 0.60),
    colorMuted: mix(0, 0.35),
    operatorName: env.VITE_OPERATOR_NAME?.trim() || "Operator pending configuration",
    contactEmail,
    contactHref: contactEmail ? `mailto:${encodeURIComponent(contactEmail)}` : undefined,
    h5Url: publicUrl(env.VITE_H5_URL, "VITE_H5_URL") || "https://h5.minitv.us/",
    adminUrl: publicUrl(env.VITE_ADMIN_URL, "VITE_ADMIN_URL") || "https://admin.minitv.us/",
    androidApkUrl: publicUrl(env.VITE_ANDROID_APK_URL, "VITE_ANDROID_APK_URL"),
    iosAppUrl: publicUrl(env.VITE_IOS_APP_URL, "VITE_IOS_APP_URL"),
    googlePlayUrl: publicUrl(env.VITE_GOOGLE_PLAY_URL, "VITE_GOOGLE_PLAY_URL"),
  };
}
