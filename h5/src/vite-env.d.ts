/// <reference types="vite/client" />
import type { BrandingEnv } from "../../shared/branding";

declare global {
  interface ImportMetaEnv extends BrandingEnv {}
}
