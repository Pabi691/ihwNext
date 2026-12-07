import SiteSettings from "@/components/SiteSettings";

export default function SaleBanner() {
  return (
    <SiteSettings parts={["sale"]} title="Sale banner" saveLabel="Save sale banner"
      intro="The badge and line of text above the website's sale section. Products join the sale with the Sale switch in the product editor." />
  );
}
