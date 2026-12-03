import { defineConfig } from "astro/config";
import studyApp from "study-app";

export default defineConfig({ integrations: [studyApp()] });
