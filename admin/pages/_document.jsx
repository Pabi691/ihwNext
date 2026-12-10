import { Html, Head, Main, NextScript } from "next/document";

// Runs before the first paint: dark unless the user picked light (UiContext).
const THEME_SCRIPT = `try{if(localStorage.getItem('ihw:theme')!=='light')document.documentElement.classList.add('dark')}catch(e){document.documentElement.classList.add('dark')}`;

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta charSet="UTF-8" />
        <meta name="robots" content="noindex, nofollow" />
        <meta name="theme-color" content="#07090e" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="icon" href="/favicon.ico" />
        <script id="ihw-theme" dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
