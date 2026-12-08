import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The iPhone app (Barb's iPhone Duo first). It wraps the phone build (npm run build:phone,
 * into dist-phone/), which carries the lessons and the app's routes inside it, so it works
 * with no network and no Mac. Her record is kept in the app's Documents folder for now.
 *
 * appId follows her other apps (com.bc.homehub, com.bc.mealplan). After changing anything
 * here, run npx cap sync ios.
 */
const config: CapacitorConfig = {
  appId: "com.bc.learningstudio",
  appName: "Learning Studio",
  webDir: "dist-phone",
  ios: {
    // The page draws its own safe areas (viewport-fit=cover); the Duo needs that to see its camera inset.
    contentInset: "never",
  },
};

export default config;
