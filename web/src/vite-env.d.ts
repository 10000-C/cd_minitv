/// <reference types="vite/client" />
import type { BrandingEnv } from "../../shared/branding";

declare global {
  interface ImportMetaEnv extends BrandingEnv {
    readonly VITE_API_BASE?: string;
  }
}
