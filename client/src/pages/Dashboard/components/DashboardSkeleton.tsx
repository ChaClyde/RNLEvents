const Bar = ({ className = "" }: { className?: string }) => (
  <div
    className={`animate-pulse rounded-md bg-[#E5E8EF] motion-reduce:animate-none ${className}`}
  />
);

const Card = ({ children }: { children: React.ReactNode }) => (
  <div className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
    {children}
  </div>
);

const DashboardSkeleton = () => {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading dashboard…</span>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Card key={index}>
            <div className="flex min-h-32 flex-col justify-between p-5 pl-6">
              <div className="flex items-center gap-2.5">
                <Bar className="h-8 w-8 rounded-lg" />
                <Bar className="h-3 w-24" />
              </div>
              <Bar className="h-8 w-20" />
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <Card key={index}>
            <div className="border-b border-[#E5E8EF] px-5 py-4">
              <Bar className="h-3.5 w-40" />
            </div>
            <div className="flex h-64 items-end gap-2 p-5">
              {[40, 65, 50, 80, 55, 90, 70, 45, 60, 75].map((i) => (
                <Bar key={i} className="flex-1 rounded-b-none" />
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default DashboardSkeleton;
