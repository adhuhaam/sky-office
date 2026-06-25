import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

const DEFAULT_HUE = 162;

export interface SystemBranding {
  appName: string;
  accentHue: number;
  logoImage: string | null;
  logoImageDark: string | null;
  companyName: string | null;
  companyAddress: string | null;
  companyPhone: string | null;
  companyEmail: string | null;
  companyWebsite: string | null;
  companyRegistrationNumber: string | null;
}

function applyAccentHue(hue: number) {
  const root = document.documentElement;
  const set = (name: string, value: string) => root.style.setProperty(name, value);
  set("--ring", `${hue} 38% 42%`);
  set("--primary", `${hue} 38% 38%`);
  set("--accent", `${hue} 45% 92%`);
  set("--accent-foreground", `${hue} 50% 24%`);
  set("--sidebar-primary", `${hue} 42% 58%`);
  set("--sidebar-accent-foreground", `${hue} 45% 75%`);
  set("--sidebar-ring", `${hue} 38% 50%`);
  set("--chart-1", `${hue} 38% 42%`);
  set("--brand-grad-from", `${hue} 45% 55%`);
  set("--brand-grad-via", `${(hue + 3) % 360} 40% 45%`);
  set("--brand-grad-to", `${(hue + 8) % 360} 35% 30%`);
}

let brandingCache: SystemBranding | null = null;
const brandingListeners = new Set<() => void>();

function notifyBrandingListeners() {
  brandingListeners.forEach((listener) => listener());
}

export function subscribeBranding(listener: () => void) {
  brandingListeners.add(listener);
  return () => brandingListeners.delete(listener);
}

export async function fetchBranding(): Promise<SystemBranding> {
  const data = await apiFetch<SystemBranding>("/system/branding");
  brandingCache = {
    appName: data.appName ?? "LEO OS",
    accentHue: data.accentHue ?? DEFAULT_HUE,
    logoImage: data.logoImage ?? null,
    logoImageDark: data.logoImageDark ?? null,
    companyName: data.companyName ?? null,
    companyAddress: data.companyAddress ?? null,
    companyPhone: data.companyPhone ?? null,
    companyEmail: data.companyEmail ?? null,
    companyWebsite: data.companyWebsite ?? null,
    companyRegistrationNumber: data.companyRegistrationNumber ?? null,
  };
  notifyBrandingListeners();
  return brandingCache;
}

export function useApplySystemSettings() {
  useEffect(() => {
    fetchBranding()
      .then((data) => {
        applyAccentHue(data.accentHue);
        document.title = data.appName;
      })
      .catch(() => {
        applyAccentHue(DEFAULT_HUE);
      });
  }, []);
}

export function useSystemBranding() {
  return useSystemSettings();
}

export function useSystemSettings() {
  const [branding, setBranding] = useState<SystemBranding>({
    appName: brandingCache?.appName ?? "LEO OS",
    accentHue: brandingCache?.accentHue ?? DEFAULT_HUE,
    logoImage: brandingCache?.logoImage ?? null,
    logoImageDark: brandingCache?.logoImageDark ?? null,
    companyName: brandingCache?.companyName ?? null,
    companyAddress: brandingCache?.companyAddress ?? null,
    companyPhone: brandingCache?.companyPhone ?? null,
    companyEmail: brandingCache?.companyEmail ?? null,
    companyWebsite: brandingCache?.companyWebsite ?? null,
    companyRegistrationNumber: brandingCache?.companyRegistrationNumber ?? null,
  });

  useEffect(() => {
    let active = true;
    const load = () => {
      fetchBranding()
        .then((data) => {
          if (active) setBranding(data);
        })
        .catch(() => undefined);
    };
    load();
    const unsubscribe = subscribeBranding(() => {
      if (active) load();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return branding;
}

export function applyAccentHuePreview(hue: number) {
  applyAccentHue(hue);
}
