import type { ProductStat } from "../../../api/dashboard";
import type { Bucket } from "../dashboardUtils";
import { Panel } from "./DashboardCards";
import ProductBars from "./ProductBars";
import StatusDonut from "./StatusDonut";

const DashboardCharts = ({
  products,
  buckets,
  totalApplications,
  isSuperAdmin,
}: {
  products: ProductStat[];
  buckets: { key: Bucket; count: number }[];
  totalApplications: number;
  isSuperAdmin: boolean;
}) => (
  <div className="mb-5 grid items-stretch gap-4 xl:grid-cols-5">
    <Panel
      className="xl:col-span-3"
      title="Applications by Product"
      subtitle={
        isSuperAdmin
          ? "Volume and decision split for every loan product"
          : "Volume and decision split for the products assigned to you"
      }
    >
      <ProductBars products={products} />
    </Panel>
    <Panel
      className="xl:col-span-2"
      title="Application Status"
      subtitle="Totals of applications"
    >
      <StatusDonut slices={buckets} total={totalApplications} />
    </Panel>
  </div>
);

export default DashboardCharts;
