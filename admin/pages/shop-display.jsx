import SiteSettings from "@/components/SiteSettings";

export default function ShopSettings() {
  return (
    <SiteSettings parts={["checkout", "visibility"]} title="Shop settings"
      intro="The minimum order value, and how products appear in the website's shop, category and homepage lists." />
  );
}
