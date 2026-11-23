import React from "react";
import Document, {
  Html,
  Head,
  Main,
  NextScript,
  type DocumentContext,
  type DocumentInitialProps,
} from "next/document";
import { getSiteCode, EMPTY_SITE_CODE, type SiteCode } from "@/utils/siteCode.server";
import { htmlToElements } from "@/utils/htmlToElements";

type Props = DocumentInitialProps & { siteCode: SiteCode };

/**
 * Site-wide custom code (CRM → Settings → Custom Code) is placed here:
 *   Head        → inside <head>
 *   Body start  → right after <body>
 *   Body end    → just before </body>
 * This is where the site's tracking lives (Google Tag Manager, Analytics,
 * Google Ads, Meta Pixel, with their <noscript> fallbacks) — none of it is
 * hard-coded any more. Page-specific head code (CRM → Pages → Head Code) is
 * added by SeoHead.
 */
class MyDocument extends Document<Props> {
  static async getInitialProps(ctx: DocumentContext): Promise<Props> {
    const [initialProps, siteCode] = await Promise.all([
      Document.getInitialProps(ctx),
      getSiteCode(),
    ]);
    return { ...initialProps, siteCode };
  }

  render() {
    const code = this.props.siteCode || EMPTY_SITE_CODE;
    return (
      <Html lang="en">
        <Head>{htmlToElements(code.head, "site-head")}</Head>
        <body>
          {htmlToElements(code.bodyStart, "site-body-start")}
          <Main />
          <NextScript />
          {htmlToElements(code.bodyEnd, "site-body-end")}
        </body>
      </Html>
    );
  }
}

export default MyDocument;
