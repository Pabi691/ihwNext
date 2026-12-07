import SiteSettings from "@/components/SiteSettings";

export default function WebsiteTheme() {
  return (
    <SiteSettings parts={["theme"]} title="Website theme" saveLabel="Save theme"
      intro="Festival colours, banners and greetings, plus the Christmas effects. The mobile app follows the festival theme too." />
  );
}
