export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-4xl font-bold">Dashboard</h1>
      <div className="stats stats-vertical mt-8 w-full bg-base-100 shadow-sm lg:stats-horizontal">
        <div className="stat">
          <div className="stat-title">Total earned to date</div>
          <div className="stat-value numeric">₹0.00</div>
        </div>
        <div className="stat">
          <div className="stat-title">Redeemable now</div>
          <div className="stat-value numeric">₹0.00</div>
        </div>
        <div className="stat">
          <div className="stat-title">Pending</div>
          <div className="stat-value numeric">₹0.00</div>
        </div>
      </div>
      <div className="alert mt-8">
        Sign-in and production persistence are configured only after the required environment and Azure resources are
        supplied.
      </div>
    </div>
  );
}
