import "@/styles/globals.css";
// After globals.css: the dark look for the existing pages must come after the
// Tailwind utilities it remaps.
import "@/styles/legacy-dark.css";
import Head from "next/head";
import { AdminProvider } from "@/components/AdminContext";
import { UiProvider } from "@/components/UiContext";

export default function App({ Component, pageProps }) {
  return (
    <UiProvider>
      <AdminProvider>
        <Head>
          <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
        </Head>
        <Component {...pageProps} />
      </AdminProvider>
    </UiProvider>
  );
}
