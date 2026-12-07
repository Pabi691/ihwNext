import SiteSettings from "@/components/SiteSettings";

export default function TrackingCode() {
  return (
    <SiteSettings parts={["code"]} title="Tracking code" saveLabel="Save code"
      intro="Google Tag Manager, Analytics, Ads, Meta Pixel and verification tags that load on every page of the website." />
  );
}
